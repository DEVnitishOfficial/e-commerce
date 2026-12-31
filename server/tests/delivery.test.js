import assert from "node:assert/strict";
import { after as afterAll, before as beforeAll, describe, it } from "node:test";
import mongoose from "mongoose";
import { startApi } from "./helpers.js";

const ADDRESS = {
  firstName: "Asha", lastName: "Rao", streetAddress: "12 MG Road", city: "Pune", state: "Maharashtra",
  zipCode: "411001", mobile: "9876543210",
};
const SHIPMENT = {
  courier: "Delhivery", trackingNumber: "DL-12345", trackingUrl: "https://example.com/DL-12345",
  expectedDelivery: "2099-01-05",
};
let api;
let stop;
let admin;
let customer;
let product;

const model = (name) => mongoose.model(name);
const signup = async (name) => {
  const body = { firstName: name, lastName: "Test", email: `${name}@example.com`, password: "password123" };
  const token = (await api("POST", "/auth/signup", { body })).body.data.jwt;
  const call = (method, path, data) => api(method, path, { token, body: data });
  const addressId = (await call("POST", "/api/addresses", ADDRESS)).body.data._id;
  return { call, addressId };
};
const newOrder = async (buyer = customer) => {
  await buyer.call("PUT", "/api/cart/add", { productId: product._id, size: "M", quantity: 2 });
  const body = { addressId: buyer.addressId, paymentMethod: "COD", expectedTotal: 1200 };
  const response = await buyer.call("POST", "/api/orders", body);
  assert.equal(response.status, 201, JSON.stringify(response.body));
  return response.body.data._id;
};
const act = (id, action, body) => admin.call("PUT", `/api/admin/orders/${id}/${action}`, body);
const STEPS = [["confirmed"], ["ship", SHIPMENT], ["out-for-delivery"], ["deliver"]];
const advance = async (id, count) => {
  for (const step of STEPS.slice(0, count)) assert.equal((await act(id, ...step)).status, 200, step[0]);
};
const stock = async () => (await model("products").findById(product._id)).quantity;
const list = async (query) => {
  const response = await admin.call("GET", `/api/admin/orders?${query}`);
  assert.equal(response.status, 200, JSON.stringify(response.body));
  return response.body.data;
};

beforeAll(async () => {
  ({ api, stop } = await startApi());
  admin = await signup("admin");
  customer = await signup("customer");
  await model("users").updateOne({ email: "admin@example.com" }, { role: "ADMIN" });
  product = await model("products").create({
    title: "Kurta", description: "Cotton", brand: "Acme", color: "Green", imageUrl: "https://example.com/a.jpg",
    price: 1000, discountedPrice: 600, discountPercent: 40, quantity: 1000, category: new mongoose.Types.ObjectId(),
    sizes: [{ name: "M", quantity: 1000 }],
  });
});
afterAll(() => stop?.());

describe("delivery", () => {
  it("goes from placed to delivered and marks the cash as paid", async () => {
    const id = await newOrder();
    const confirmed = (await act(id, "confirmed")).body.data;
    assert.deepEqual([confirmed.status, confirmed.nextStatus, confirmed.shipment], ["CONFIRMED", "SHIPPED", null]);
    assert.equal(confirmed.customer.email, "customer@example.com");
    assert.equal(confirmed.customer.password, undefined);

    const shipped = (await act(id, "ship", SHIPMENT)).body.data;
    assert.deepEqual(shipped.shipment, SHIPMENT);
    const out = (await act(id, "out-for-delivery")).body.data;
    assert.deepEqual([out.nextStatus, out.paymentStatus], ["DELIVERED", "PENDING"]);
    const before = Date.now();
    assert.equal((await act(id, "deliver")).status, 200);
    const after = Date.now();

    const seen = (await customer.call("GET", `/api/orders/${id}`)).body.data;
    assert.deepEqual([seen.status, seen.paymentStatus, seen.canCancel], ["DELIVERED", "PAID", false]);
    assert.deepEqual(seen.shipment, SHIPMENT);
    const deliveredAt = Date.parse(seen.deliveredAt);
    assert.ok(deliveredAt >= before && deliveredAt <= after);
    assert.deepEqual(
      seen.statusHistory.map(({ status }) => status),
      ["PLACED", "CONFIRMED", "SHIPPED", "OUT_FOR_DELIVERY", "DELIVERED"]
    );
    assert.deepEqual(Object.keys(seen.statusHistory[1]), ["status", "at"], "the admin's id is not shown");
    assert.equal(seen.customer, undefined);
  });

  it("allows only the next step from every status", async () => {
    for (let done = 0; done <= STEPS.length; done++) {
      const id = await newOrder();
      await advance(id, done);
      for (const [index, step] of STEPS.entries()) {
        if (index !== done) assert.equal((await act(id, ...step)).status, 409, `${step[0]} after ${done} steps`);
      }
    }
  });

  it("needs valid shipping details", async () => {
    const id = await newOrder();
    await advance(id, 1);
    const cases = [
      [{ courier: undefined }, "courier"], [{ trackingNumber: "a b" }, "trackingNumber"],
      [{ trackingUrl: "javascript:alert(1)" }, "trackingUrl"],
      [{ expectedDelivery: "2020-01-01" }, "expectedDelivery"], [{ expectedDelivery: "2099-02-30" }, "expectedDelivery"],
      [{ expectedDelivery: undefined }, "expectedDelivery"],
    ];
    for (const [change, field] of cases) {
      const response = await act(id, "ship", { ...SHIPMENT, ...change });
      assert.equal(response.status, 400, JSON.stringify(change));
      assert.deepEqual(response.body.errors.map((error) => error.field), [field]);
    }
    assert.equal((await act(id, "ship", { ...SHIPMENT, trackingUrl: undefined })).status, 200);
  });

  it("lets only one of a shipping admin and a cancelling customer win", async () => {
    const id = await newOrder();
    await advance(id, 1);
    const before = await stock();
    const [ship, cancel] = await Promise.all([
      act(id, "ship", SHIPMENT),
      customer.call("PUT", `/api/orders/${id}/cancel`),
    ]);
    assert.deepEqual([ship.status, cancel.status].sort(), [200, 409]);
    const { status } = (await customer.call("GET", `/api/orders/${id}`)).body.data;
    assert.equal(status, ship.status === 200 ? "SHIPPED" : "CANCELLED");
    assert.equal(await stock(), ship.status === 200 ? before : before + 2);
  });
});

describe("cancelling by the shop", () => {
  it("works until delivery, needs a reason and returns the stock", async () => {
    for (const done of [0, 1, 2, 3]) {
      const before = await stock();
      const id = await newOrder();
      await advance(id, done);
      assert.equal((await act(id, "cancel")).status, 400);
      const { status, body } = await act(id, "cancel", { reason: "Customer refused the parcel" });
      assert.equal(status, 200);
      assert.deepEqual([body.data.status, body.data.paymentStatus], ["CANCELLED", "CANCELLED"]);
      assert.deepEqual(body.data.cancellation, { by: "SHOP", reason: "Customer refused the parcel" });
      assert.equal(await stock(), before);
    }
    const delivered = await newOrder();
    await advance(delivered, 4);
    assert.equal((await act(delivered, "cancel", { reason: "Too late" })).status, 409);
  });

  it("does not let an admin skip the reason through the customer route", async () => {
    const id = await newOrder();
    assert.equal((await admin.call("PUT", `/api/orders/${id}/cancel`)).status, 404);
  });

  it("records the customer's own reason", async () => {
    const id = await newOrder();
    const { data } = (await customer.call("PUT", `/api/orders/${id}/cancel`, { reason: "Wrong size" })).body;
    assert.deepEqual(data.cancellation, { by: "CUSTOMER", reason: "Wrong size" });
  });
});

describe("admin order list", () => {
  it("filters and splits into pages", async () => {
    const other = await signup("other");
    const [first, second] = [await newOrder(other), await newOrder(other)];
    await advance(first, 4);
    const ids = async (query) => (await list(query)).content.map(({ _id }) => _id);
    const email = "email=OTHER@example.com";

    assert.deepEqual(await ids(email), [second, first]);
    assert.deepEqual(await ids(`${email}&status=DELIVERED`), [first]);
    assert.deepEqual(await ids(`${email}&paymentStatus=PENDING`), [second]);
    assert.deepEqual(await ids(`${email}&pageSize=1&pageNumber=2`), [first]);
    assert.deepEqual(await ids(`orderId=${first}`), [first]);
    assert.deepEqual(await ids("email=nobody@example.com"), []);
    assert.equal((await list(email)).totalItems, 2);
    assert.equal((await list(email)).content[0].customer.firstName, "other");
  });

  it("counts the orders in every status", async () => {
    const counts = async () => (await admin.call("GET", "/api/admin/orders/counts")).body.data;
    const before = await counts();
    assert.deepEqual(Object.keys(before), [
      "PENDING", "PLACED", "CONFIRMED", "SHIPPED", "OUT_FOR_DELIVERY", "DELIVERED", "CANCELLED",
    ]);
    await newOrder();
    await advance(await newOrder(), 2);
    assert.deepEqual(await counts(), { ...before, PLACED: before.PLACED + 1, SHIPPED: before.SHIPPED + 1 });
  });

  it("shows one order as the shop sees it, also the admin's own", async () => {
    const id = await newOrder(admin);
    await advance(id, 2);
    const asShop = (await admin.call("GET", `/api/admin/orders/${id}`)).body.data;
    assert.deepEqual([asShop.nextStatus, asShop.canCancel], ["OUT_FOR_DELIVERY", true]);
    assert.equal(asShop.customer.email, "admin@example.com");
    assert.equal(asShop.customer.password, undefined);
    assert.equal((await admin.call("GET", `/api/orders/${id}`)).body.data.canCancel, false);
    assert.equal((await admin.call("GET", "/api/admin/orders/507f1f77bcf86cd799439011")).status, 404);
    assert.equal((await admin.call("GET", "/api/admin/orders/nonsense")).status, 400);
  });

  it("is closed to customers", async () => {
    const id = await newOrder();
    for (const path of ["", "/counts", `/${id}`]) {
      assert.equal((await customer.call("GET", `/api/admin/orders${path}`)).status, 403, path);
      assert.equal((await api("GET", `/api/admin/orders${path}`)).status, 401, path);
    }
  });

  it("uses Indian days for dates", async () => {
    const id = await newOrder();
    // 20:00 UTC on 9 March is 01:30 on 10 March in India.
    await model("orders").collection.updateOne(
      { _id: new mongoose.Types.ObjectId(id) },
      { $set: { createdAt: new Date("2020-03-09T20:00:00Z") } }
    );
    const found = async (from, to) => (await list(`from=${from}&to=${to}`)).totalItems;
    assert.equal(await found("2020-03-10", "2020-03-10"), 1);
    assert.equal(await found("2020-03-09", "2020-03-09"), 0);
  });

  it("rejects invalid filters", async () => {
    for (const query of ["status=LOST", "orderId=bad", "from=yesterday", "from=2027-02-02&to=2027-02-01", "email[$ne]=x"]) {
      assert.equal((await admin.call("GET", `/api/admin/orders?${query}`)).status, 400, query);
    }
  });
});
