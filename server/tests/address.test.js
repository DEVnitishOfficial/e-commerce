import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import mongoose from "mongoose";
import { startApi } from "./helpers.js";

const ADDRESS = {
  firstName: "Asha", lastName: "Rao", streetAddress: "12 MG Road", city: "Pune", state: "Maharashtra",
  zipCode: "411001", mobile: "9876543210",
};
let api;
let stop;
let count = 0;

before(async () => ({ api, stop } = await startApi()));
after(() => stop?.());

// Each customer gets the four address calls, already logged in.
const newCustomer = async () => {
  const body = { firstName: "Asha", lastName: "Rao", email: `a${++count}@example.com`, password: "password123" };
  const token = (await api("POST", "/auth/signup", { body })).body.data.jwt;
  return {
    token,
    list: async () => (await api("GET", "/api/addresses", { token })).body.data,
    add: (change) => api("POST", "/api/addresses", { token, body: { ...ADDRESS, ...change } }),
    edit: (id, body) => api("PATCH", `/api/addresses/${id}`, { token, body }),
    remove: (id) => api("DELETE", `/api/addresses/${id}`, { token }),
  };
};
const defaults = (addresses) => addresses.filter(({ isDefault }) => isDefault).map(({ city }) => city);

describe("addresses", () => {
  it("adds, lists, edits and deletes", async () => {
    const customer = await newCustomer();
    assert.deepEqual(await customer.list(), []);

    const added = await customer.add();
    assert.equal(added.status, 201, JSON.stringify(added.body));
    const { _id, isDefault, ...details } = added.body.data;
    assert.deepEqual(details, ADDRESS);
    assert.equal(isDefault, true, "the first address is the default");

    const edited = await customer.edit(_id, { city: "Mumbai", zipCode: "400001" });
    assert.equal(edited.status, 200);
    assert.deepEqual(await customer.list(), [{ ...added.body.data, city: "Mumbai", zipCode: "400001" }]);

    assert.equal((await customer.remove(_id)).status, 200);
    assert.deepEqual(await customer.list(), []);
    assert.equal((await customer.remove(_id)).status, 404);
  });

  it("always has exactly one default, listed first", async () => {
    const customer = await newCustomer();
    const first = (await customer.add({ city: "First" })).body.data;
    const second = (await customer.add({ city: "Second" })).body.data;
    assert.deepEqual(defaults(await customer.list()), ["First"]);
    assert.equal((await customer.list())[0].city, "First");

    await customer.edit(second._id, { isDefault: true });
    assert.deepEqual(defaults(await customer.list()), ["Second"]);
    await customer.add({ city: "Third", isDefault: true });
    assert.deepEqual(defaults(await customer.list()), ["Third"]);

    const third = (await customer.list())[0];
    await customer.remove(first._id);
    assert.deepEqual(defaults(await customer.list()), ["Third"], "deleting another address changes nothing");
    await customer.remove(third._id);
    assert.deepEqual(defaults(await customer.list()), ["Second"], "the newest one left takes over");
  });

  it("keeps one default when several are added at once", async () => {
    const customer = await newCustomer();
    const results = await Promise.all(["Aa", "Bb", "Cc", "Dd"].map((city) => customer.add({ city })));
    assert.deepEqual(results.map(({ status }) => status), [201, 201, 201, 201]);
    assert.equal(defaults(await customer.list()).length, 1);
  });

  it("rejects invalid details and names the field", async () => {
    const customer = await newCustomer();
    const cases = {
      zipCode: ["1234", "012345", "4110011", 411001, undefined],
      mobile: ["12345", "phone"],
      city: ["", "x".repeat(61)],
      streetAddress: ["  "],
      firstName: [{ $ne: null }],
      isDefault: ["yes"],
    };
    for (const [field, values] of Object.entries(cases)) {
      for (const value of values) {
        const response = await customer.add({ [field]: value });
        assert.equal(response.status, 400, `${field}: ${value}`);
        assert.deepEqual(response.body.errors.map((error) => error.field), [field]);
      }
    }
    assert.deepEqual(await customer.list(), []);
  });

  it("rejects empty, unknown and invalid edits", async () => {
    const customer = await newCustomer();
    const { _id } = (await customer.add()).body.data;
    for (const body of [{}, { user: "x" }, { city: "" }, { isDefault: false }]) {
      assert.equal((await customer.edit(_id, body)).status, 400, JSON.stringify(body));
    }
    assert.equal((await customer.edit("bad-id", { city: "Pune" })).status, 400);
  });

  it("stops at 20 addresses", async () => {
    const customer = await newCustomer();
    for (let i = 0; i < 20; i++) assert.equal((await customer.add()).status, 201);
    assert.equal((await customer.add()).status, 409);
  });
});

describe("address ownership", () => {
  it("needs a login", async () => {
    for (const [method, path] of [["GET", ""], ["POST", ""], ["PATCH", "/x"], ["DELETE", "/x"]]) {
      assert.equal((await api(method, `/api/addresses${path}`, { body: method === "GET" ? undefined : {} })).status, 401);
    }
  });

  it("hides another customer's address", async () => {
    const owner = await newCustomer();
    const other = await newCustomer();
    const { _id } = (await owner.add({ user: "someone-else" })).body.data;
    assert.deepEqual(await other.list(), []);
    assert.equal((await other.edit(_id, { city: "Stolen" })).status, 404);
    assert.equal((await other.remove(_id)).status, 404);
    assert.equal((await owner.list())[0].city, "Pune");
  });

  it("applies to orders too", async () => {
    const owner = await newCustomer();
    const other = await newCustomer();
    const { _id } = (await owner.add()).body.data;
    const product = await mongoose.model("products").create({
      title: "Kurta", description: "Cotton", brand: "Acme", color: "Green", imageUrl: "https://example.com/a.jpg",
      price: 100, discountedPrice: 100, discountPercent: 0, quantity: 9, sizes: [{ name: "M", quantity: 9 }],
      category: new mongoose.Types.ObjectId(),
    });
    for (const { token } of [owner, other]) {
      await api("PUT", "/api/cart/add", { token, body: { productId: product._id, size: "M" } });
    }
    const order = (token, body) => api("POST", "/api/orders", { token, body });
    assert.equal((await order(other.token, { _id })).status, 404);
    assert.equal((await order(owner.token, { _id })).status, 201);
    assert.equal((await order(other.token, ADDRESS)).status, 201, "a first order with a new address");
    assert.equal((await other.list()).length, 1);
  });
});
