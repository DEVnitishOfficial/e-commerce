import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import mongoose from "mongoose";
import { startApi } from "./helpers.js";

const MISSING_ID = "507f1f77bcf86cd799439011";
let api;
let stop;
let count = 0;

before(async () => ({ api, stop } = await startApi()));
after(() => stop?.());

const model = (name) => mongoose.model(name);
const newProduct = async (change) => {
  const number = ++count;
  const category = await model("categories").create({ name: "Kurtas", path: `men/kurtas-${number}`, level: 2 });
  const product = await model("products").create({
    title: `Kurta ${number}`, description: "Cotton", brand: "Acme", color: "Green",
    imageUrl: "https://example.com/a.jpg", price: 1000, discountedPrice: 600, discountPercent: 40, quantity: 5,
    sizes: [{ name: "M", quantity: 5 }], category, ...change,
  });
  return product.id;
};
const newCustomer = async () => {
  const body = { firstName: "A", lastName: "B", email: `w${++count}@example.com`, password: "password123" };
  const { jwt: token, user } = (await api("POST", "/auth/signup", { body })).body.data;
  return {
    id: user._id,
    list: async (query = "") => (await api("GET", `/api/wishlist?${query}`, { token })).body.data,
    ids: async () => (await api("GET", "/api/wishlist/ids", { token })).body.data,
    save: (id) => api("PUT", `/api/wishlist/${id}`, { token }),
    remove: (id) => api("DELETE", `/api/wishlist/${id}`, { token }),
  };
};

describe("wishlist", () => {
  it("saves and removes products, the last one first", async () => {
    const customer = await newCustomer();
    const [first, second] = [await newProduct(), await newProduct()];
    assert.deepEqual(await customer.ids(), []);

    assert.deepEqual((await customer.save(first)).body.data, [first]);
    assert.deepEqual((await customer.save(second)).body.data, [second, first]);
    const { content, totalItems } = await customer.list();
    assert.equal(totalItems, 2);
    assert.deepEqual(content.map(({ product }) => product._id), [second, first]);
    assert.equal(content[0].product.category.name, "Kurtas");
    assert.deepEqual([content[0].isOnSale, content[0].previousPrice], [true, null]);

    assert.deepEqual((await customer.remove(second)).body.data, [first]);
    assert.deepEqual(await customer.ids(), [first]);
  });

  it("gives the same result when a request is sent twice", async () => {
    const customer = await newCustomer();
    const id = await newProduct();
    const answers = await Promise.all([1, 2, 3, 4].map(() => customer.save(id)));
    assert.deepEqual(answers.map(({ status }) => status), [200, 200, 200, 200]);
    assert.deepEqual(await customer.ids(), [id]);
    for (let i = 0; i < 2; i++) assert.deepEqual((await customer.remove(id)).body.data, []);
  });

  it("comes in pages", async () => {
    const customer = await newCustomer();
    const ids = [];
    for (let i = 0; i < 3; i++) ids.unshift(await newProduct());
    for (const id of ids.toReversed()) await customer.save(id);
    const page = await customer.list("pageSize=2&pageNumber=2");
    assert.deepEqual(page.content.map(({ product }) => product._id), [ids[2]]);
    assert.deepEqual([page.currentPage, page.totalPages, page.totalItems], [2, 2, 3]);
  });

  it("tells when a product is cheaper than when it was saved, but not when it costs more", async () => {
    const customer = await newCustomer();
    const id = await newProduct();
    await customer.save(id);
    const priceAt = async (discountedPrice) => {
      await model("products").updateOne({ _id: id }, { discountedPrice });
      return (await customer.list()).content[0].previousPrice;
    };
    assert.equal(await priceAt(450), 600);
    await customer.save(id);
    assert.equal((await customer.list()).content[0].previousPrice, 600, "saving again keeps the first price");
    assert.equal(await priceAt(800), null);
  });

  it("keeps a product that is no longer sold, and lets the customer remove it", async () => {
    const customer = await newCustomer();
    const id = await newProduct();
    await customer.save(id);
    await model("products").updateOne({ _id: id }, { deletedAt: new Date() });
    assert.equal((await customer.list()).content[0].isOnSale, false);
    assert.deepEqual((await customer.save(id)).body.data, [id], "saving again changes nothing");
    assert.deepEqual((await customer.remove(id)).body.data, []);
    assert.equal((await customer.save(id)).status, 404, "it cannot be saved again");
  });

  it("leaves out a product that is missing from the database", async () => {
    const customer = await newCustomer();
    const id = await newProduct();
    await customer.save(id);
    await model("products").deleteOne({ _id: id });
    assert.deepEqual((await customer.list()).content, []);
  });

  it("stops at 200 products", async () => {
    const customer = await newCustomer();
    const saved = await newProduct();
    await customer.save(saved);
    const others = Array.from({ length: 199 }, () => ({
      user: new mongoose.Types.ObjectId(customer.id), product: new mongoose.Types.ObjectId(), seenPrice: 1,
    }));
    await model("wishlist_items").insertMany(others);
    const next = await newProduct();
    assert.equal((await customer.save(next)).status, 409);
    assert.equal((await customer.save(saved)).status, 200, "what is already saved is not refused");
    await customer.remove(saved);
    assert.equal((await customer.save(next)).status, 200);
  });

  it("belongs to one customer", async () => {
    const [mine, other] = [await newCustomer(), await newCustomer()];
    const id = await newProduct();
    await mine.save(id);
    await other.remove(id);
    assert.deepEqual(await other.ids(), []);
    assert.deepEqual(await mine.ids(), [id]);
  });

  it("refuses visitors, wrong ids and unknown products", async () => {
    for (const [method, path] of [["GET", ""], ["GET", "/ids"], ["PUT", `/${MISSING_ID}`], ["DELETE", `/${MISSING_ID}`]]) {
      assert.equal((await api(method, `/api/wishlist${path}`)).status, 401, `${method} ${path}`);
    }
    const customer = await newCustomer();
    assert.equal((await customer.save(MISSING_ID)).status, 404);
    assert.equal((await customer.save("bad-id")).status, 400);
    assert.equal((await customer.remove("bad-id")).status, 400);
  });
});
