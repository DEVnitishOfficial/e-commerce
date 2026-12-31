import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import mongoose from "mongoose";
import { startApi } from "./helpers.js";

const ADDRESS = {
  firstName: "Asha", lastName: "Rao", streetAddress: "12 MG Road", city: "Pune", state: "Maharashtra",
  zipCode: "411001", mobile: "9876543210",
};
const MISSING_ID = "507f1f77bcf86cd799439011";
let api;
let stop;
let admin;
let count = 0;

before(async () => {
  ({ api, stop } = await startApi());
  admin = await newCustomer();
  await mongoose.model("users").updateOne({ email: admin.email }, { role: "ADMIN" });
});
after(() => stop?.());

const Product = () => mongoose.model("products");
const newProduct = (change) =>
  Product().create({
    title: "Kurta", description: "Cotton", brand: "Acme", color: "Green", imageUrl: "https://example.com/a.jpg",
    price: 1000, discountedPrice: 600, discountPercent: 40, quantity: 8, category: new mongoose.Types.ObjectId(),
    sizes: [{ name: "M", quantity: 5 }, { name: "L", quantity: 3 }],
    ...change,
  });
const stock = async ({ _id }) => {
  const { sizes, quantity } = await Product().findById(_id).lean();
  return [...sizes.map((size) => size.quantity), quantity];
};

const newCustomer = async () => {
  const email = `o${++count}@example.com`;
  const body = { firstName: "Asha", lastName: "Rao", email, password: "password123" };
  const token = (await api("POST", "/auth/signup", { body })).body.data.jwt;
  const addressId = (await api("POST", "/api/addresses", { token, body: ADDRESS })).body.data._id;
  const call = (method, path, data) => api(method, path, { token, body: data });
  return {
    token, email, addressId, call,
    add: (product, size = "M", quantity = 1) =>
      call("PUT", "/api/cart/add", { productId: product._id, size, quantity }),
    cart: async () => (await call("GET", "/api/cart")).body.data,
    order: (expectedTotal, change) =>
      call("POST", "/api/orders", { addressId, paymentMethod: "COD", expectedTotal, ...change }),
    cancel: (id) => call("PUT", `/api/orders/${id}/cancel`),
    history: async (query = "") => (await call("GET", `/api/orders/user?${query}`)).body.data,
  };
};
const placeOrder = async (customer, product, quantity = 1) => {
  await customer.add(product, "M", quantity);
  const response = await customer.order(600 * quantity);
  assert.equal(response.status, 201, JSON.stringify(response.body));
  return response.body.data;
};
const orderCount = () => mongoose.model("orders").countDocuments();

describe("checkout preview", () => {
  it("shows the final price and address without saving anything", async () => {
    const customer = await newCustomer();
    const product = await newProduct();
    await customer.add(product, "M", 2);
    const before = await orderCount();
    const { status, body } = await customer.call("POST", "/api/checkout/preview", {});
    assert.equal(status, 200, JSON.stringify(body));
    assert.equal(body.data.totalDiscountedPrice, 1200);
    assert.deepEqual(body.data.shippingAddress, { _id: customer.addressId, ...ADDRESS });
    assert.deepEqual(body.data.paymentMethods, ["COD"]);
    assert.equal(body.data.canCheckout, true);
    assert.equal(await orderCount(), before);
    assert.deepEqual(await stock(product), [5, 3, 8]);
  });

  it("cannot be completed without an address", async () => {
    const customer = await newCustomer();
    await customer.add(await newProduct());
    await customer.call("DELETE", `/api/addresses/${customer.addressId}`);
    const { data } = (await customer.call("POST", "/api/checkout/preview", {})).body;
    assert.deepEqual([data.shippingAddress, data.canCheckout], [null, false]);
  });
});

describe("placing an order", () => {
  it("saves the order, takes the stock and empties the cart", async () => {
    const customer = await newCustomer();
    const product = await newProduct();
    await customer.add(product, "M", 2);
    await customer.add(product, "L", 1);
    const { status, body } = await customer.order(1800);
    assert.equal(status, 201, JSON.stringify(body));

    const order = body.data;
    assert.deepEqual(
      [order.status, order.paymentMethod, order.paymentStatus, order.canCancel],
      ["PLACED", "COD", "PENDING", true]
    );
    assert.deepEqual([order.totalItems, order.totalPrice, order.totalDiscountedPrice, order.discount], [3, 3000, 1800, 1200]);
    assert.deepEqual(order.items.map((item) => [item.size, item.quantity, item.unitDiscountedPrice]), [["M", 2, 600], ["L", 1, 600]]);
    assert.deepEqual(order.shippingAddress, ADDRESS);
    assert.deepEqual(order.statusHistory.map((entry) => entry.status), ["PLACED"]);
    assert.deepEqual(await stock(product), [3, 2, 5]);
    assert.deepEqual((await customer.cart()).items, []);
  });

  it("keeps its own copy of the product and address", async () => {
    const customer = await newCustomer();
    const product = await newProduct();
    const { _id } = await placeOrder(customer, product);
    await product.updateOne({ title: "Renamed", price: 9999, discountedPrice: 9999, deletedAt: new Date() });
    await customer.call("PATCH", `/api/addresses/${customer.addressId}`, { city: "Mumbai" });
    await customer.call("DELETE", `/api/addresses/${customer.addressId}`);
    const order = (await customer.call("GET", `/api/orders/${_id}`)).body.data;
    assert.deepEqual([order.items[0].title, order.items[0].unitDiscountedPrice], ["Kurta", 600]);
    assert.equal(order.shippingAddress.city, "Pune");
  });

  it("rejects invalid requests", async () => {
    const customer = await newCustomer();
    await customer.add(await newProduct());
    const invalid = [
      { addressId: undefined }, { addressId: "bad" }, { addressId: { $ne: null } },
      { paymentMethod: "FREE" }, { paymentMethod: undefined }, { expectedTotal: "600" }, { expectedTotal: undefined },
    ];
    for (const change of invalid) {
      assert.equal((await customer.order(600, change)).status, 400, JSON.stringify(change));
    }
    assert.equal((await customer.order(600, { addressId: MISSING_ID })).status, 404);
    assert.equal((await customer.cart()).items.length, 1);
  });

  it("refuses an empty cart, a changed price and missing stock", async () => {
    const customer = await newCustomer();
    assert.match((await customer.order(0)).body.message, /bag is empty/);

    const product = await newProduct();
    await customer.add(product, "M", 2);
    await product.updateOne({ discountedPrice: 700 });
    assert.match((await customer.order(1200)).body.message, /price of your bag has changed/);
    assert.match((await customer.order(1)).body.message, /price of your bag has changed/);

    await product.updateOne({ sizes: [{ name: "M", quantity: 1 }], quantity: 1 });
    assert.equal((await customer.order(1400)).status, 409);
    assert.deepEqual(await stock(product), [1, 1]);
    assert.equal((await customer.cart()).items.length, 1);
    assert.equal((await customer.history()).totalItems, 0);
  });

  it("creates one order when the button is clicked twice", async () => {
    const customer = await newCustomer();
    const product = await newProduct();
    await customer.add(product);
    const results = await Promise.all([1, 2, 3].map(() => customer.order(600)));
    assert.deepEqual(results.map(({ status }) => status).sort(), [201, 409, 409]);
    assert.equal((await customer.history()).totalItems, 1);
    assert.deepEqual(await stock(product), [4, 3, 7]);
  });

  it("gives the same order back when a request is repeated", async () => {
    const customer = await newCustomer();
    const product = await newProduct();
    const requestKey = "purchase-0000000001";
    await customer.add(product);
    const both = await Promise.all([customer.order(600, { requestKey }), customer.order(600, { requestKey })]);
    assert.deepEqual(both.map(({ status }) => status), [201, 201]);
    const { _id } = both[0].body.data;
    assert.equal(both[1].body.data._id, _id);

    // Even after the bag has been filled again.
    await customer.add(product);
    assert.equal((await customer.order(600, { requestKey })).body.data._id, _id);
    assert.equal((await customer.cart()).totalItems, 1);
    assert.deepEqual(await stock(product), [4, 3, 7]);
    assert.notEqual((await customer.order(600, { requestKey: "purchase-0000000002" })).body.data._id, _id);
  });

  it("refuses other items or another address than the customer saw", async () => {
    const customer = await newCustomer();
    const product = await newProduct();
    await customer.add(product, "L");
    const item = { productId: String(product._id), size: "L", quantity: 1 };
    const seen = { expectedItems: [item], expectedAddress: ADDRESS };
    const refused = async (change, message) => {
      const { status, body } = await customer.order(600, { ...seen, ...change });
      assert.equal(status, 409);
      assert.match(body.message, message);
    };
    await refused({ expectedItems: [{ ...item, size: "M" }] }, /bag has changed/);
    await refused({ expectedItems: [] }, /bag has changed/);
    await refused({ expectedAddress: { ...ADDRESS, streetAddress: "1 Old Road" } }, /address has changed/);
    assert.equal((await customer.order(600, { ...seen, expectedAddress: { city: "Pune" } })).status, 400);
    assert.deepEqual(await stock(product), [5, 3, 8]);

    const requestKey = "purchase-0000000006";
    const { _id } = (await customer.order(600, { ...seen, requestKey })).body.data;
    assert.ok(_id);
    // The bag is empty now, but the repeated request still finds its order.
    assert.equal((await customer.order(600, { ...seen, requestKey })).body.data._id, _id);
  });

  it("gives every order its own short number", async () => {
    const product = await newProduct();
    const customers = await Promise.all([1, 2, 3].map(newCustomer));
    const orders = await Promise.all(customers.map((customer) => placeOrder(customer, product)));
    const numbers = orders.map(({ orderNumber }) => orderNumber);
    for (const number of numbers) assert.match(number, /^TA-1\d{4}$/);
    assert.equal(new Set(numbers).size, 3);

    const find = (number) => admin.call("GET", `/api/admin/orders?orderNumber=${number}`);
    const found = (await find(numbers[1].toLowerCase())).body.data.content;
    assert.deepEqual(found.map(({ _id }) => _id), [orders[1]._id]);
    assert.equal((await find("10245")).status, 400);
  });

  it("keeps the request keys of customers apart", async () => {
    const product = await newProduct();
    const requestKey = "purchase-0000000003";
    const ids = [];
    for (const customer of [await newCustomer(), await newCustomer()]) {
      await customer.add(product);
      ids.push((await customer.order(600, { requestKey })).body.data._id);
      assert.equal((await customer.order(600, { requestKey: "short" })).status, 400);
    }
    assert.notEqual(ids[0], ids[1]);
  });

  it("never sells more than the stock", async () => {
    const product = await newProduct({ sizes: [{ name: "M", quantity: 2 }], quantity: 2 });
    const customers = await Promise.all([1, 2, 3, 4, 5].map(() => newCustomer()));
    await Promise.all(customers.map((customer) => customer.add(product)));
    const results = await Promise.all(customers.map((customer) => customer.order(600)));
    assert.deepEqual(results.map(({ status }) => status).sort(), [201, 201, 409, 409, 409]);
    assert.deepEqual(await stock(product), [0, 0]);
  });

  it("changes nothing when a later step fails", async (t) => {
    const customer = await newCustomer();
    const product = await newProduct();
    await customer.add(product);
    const before = await orderCount();
    t.mock.method(console, "error", () => {});
    t.mock.method(mongoose.model("cart").prototype, "save", () => Promise.reject(new Error("power cut")));
    assert.equal((await customer.order(600)).status, 500);
    t.mock.restoreAll();
    assert.deepEqual(await stock(product), [5, 3, 8]);
    assert.equal(await orderCount(), before);
    assert.equal((await customer.order(600)).status, 201, "trying again works");
  });
});

describe("cancelling", () => {
  it("returns the stock once, even when clicked twice", async () => {
    const customer = await newCustomer();
    const product = await newProduct();
    const { _id } = await placeOrder(customer, product, 2);
    assert.deepEqual(await stock(product), [3, 3, 6]);
    const results = await Promise.all([customer.cancel(_id), customer.cancel(_id)]);
    assert.deepEqual(results.map(({ status }) => status).sort(), [200, 409]);
    const { data } = results.find(({ status }) => status === 200).body;
    assert.deepEqual([data.status, data.paymentStatus, data.canCancel], ["CANCELLED", "CANCELLED", false]);
    assert.deepEqual(data.statusHistory.map((entry) => entry.status), ["PLACED", "CANCELLED"]);
    assert.deepEqual(await stock(product), [5, 3, 8]);
  });

  it("works until the order is shipped", async () => {
    const customer = await newCustomer();
    const product = await newProduct();
    const SHIPMENT = { courier: "Delhivery", trackingNumber: "DL12345", expectedDelivery: "2099-01-01" };
    const move = (id, action) => admin.call("PUT", `/api/admin/orders/${id}/${action}`, SHIPMENT);

    const confirmed = await placeOrder(customer, product);
    assert.equal((await move(confirmed._id, "confirmed")).status, 200);
    assert.equal((await customer.cancel(confirmed._id)).status, 200);

    const shipped = await placeOrder(customer, product);
    assert.equal((await move(shipped._id, "ship")).status, 409, "must be confirmed first");
    await move(shipped._id, "confirmed");
    assert.equal((await move(shipped._id, "ship")).status, 200);
    const refused = await customer.cancel(shipped._id);
    assert.equal(refused.status, 409);
    assert.match(refused.body.message, /already on its way/);
    assert.deepEqual(await stock(product), [4, 3, 7]);
  });

  it("copes with a size that no longer exists", async () => {
    const customer = await newCustomer();
    const product = await newProduct();
    const { _id } = await placeOrder(customer, product);
    await product.updateOne({ sizes: [{ name: "S", quantity: 1 }], quantity: 1 });
    assert.equal((await customer.cancel(_id)).status, 200);
    assert.deepEqual(await stock(product), [1, 1]);
  });
});

describe("order history and ownership", () => {
  it("lists every status, newest first, in pages", async () => {
    const customer = await newCustomer();
    const product = await newProduct();
    const first = await placeOrder(customer, product);
    const second = await placeOrder(customer, product);
    await customer.cancel(first._id);
    const ids = async (query) => (await customer.history(query)).content.map(({ _id }) => _id);
    assert.deepEqual(await ids(), [second._id, first._id]);
    assert.deepEqual(await ids("status=CANCELLED"), [first._id]);
    assert.deepEqual(await ids("pageSize=1&pageNumber=2"), [first._id]);
    assert.equal((await customer.call("GET", "/api/orders/user?status=OTHER")).status, 400);
  });

  it("hides orders and addresses from other customers", async () => {
    const [owner, other] = [await newCustomer(), await newCustomer()];
    const { _id } = await placeOrder(owner, await newProduct());
    assert.equal((await other.call("GET", `/api/orders/${_id}`)).status, 404);
    assert.equal((await other.cancel(_id)).status, 404);
    assert.equal((await other.history()).totalItems, 0);

    await other.add(await newProduct());
    assert.equal((await other.order(600, { addressId: owner.addressId })).status, 404);
    const preview = await other.call("POST", "/api/checkout/preview", { addressId: owner.addressId });
    assert.equal(preview.status, 404);

    const seenByAdmin = await admin.call("GET", `/api/orders/${_id}`);
    assert.equal(seenByAdmin.status, 200);
  });

  it("needs a login", async () => {
    const calls = [["POST", "/api/checkout/preview"], ["POST", "/api/orders"], ["GET", "/api/orders/user"],
      ["GET", `/api/orders/${MISSING_ID}`], ["PUT", `/api/orders/${MISSING_ID}/cancel`]];
    for (const [method, path] of calls) assert.equal((await api(method, path)).status, 401, path);
  });

  it("finds orders with any of several statuses", async () => {
    const customer = await newCustomer();
    const product = await newProduct();
    const [placed, cancelled, confirmed] = [
      await placeOrder(customer, product), await placeOrder(customer, product), await placeOrder(customer, product),
    ];
    await customer.cancel(cancelled._id);
    await admin.call("PUT", `/api/admin/orders/${confirmed._id}/confirmed`);
    const ids = async (query) => (await customer.history(query)).content.map(({ _id }) => _id);
    assert.deepEqual(await ids("status=PLACED,CONFIRMED"), [confirmed._id, placed._id]);
    assert.deepEqual(await ids("status=CANCELLED"), [cancelled._id]);
    assert.equal((await customer.call("GET", "/api/orders/user?status=PLACED,LOST")).status, 400);
  });

  it("treats an admin's own order like any customer's, and explains why it cannot be cancelled", async () => {
    const own = await placeOrder(admin, await newProduct());
    const path = `/api/admin/orders/${own._id}`;
    const read = async () => (await admin.call("GET", `/api/orders/${own._id}`)).body.data;
    assert.equal((await read()).customer, undefined);
    await admin.call("PUT", `${path}/confirmed`);
    await admin.call("PUT", `${path}/ship`, {
      courier: "Delhivery", trackingNumber: "DL-12345", expectedDelivery: "2099-01-31",
    });
    assert.equal((await read()).canCancel, false);
    const { status, body } = await admin.cancel(own._id);
    assert.equal(status, 409);
    assert.match(body.message, /already on its way/);
  });

  it("lets an admin delete only cancelled orders", async () => {
    const customer = await newCustomer();
    const { _id } = await placeOrder(customer, await newProduct());
    const remove = () => admin.call("DELETE", `/api/admin/orders/${_id}/delete`);
    assert.equal((await remove()).status, 409);
    await customer.cancel(_id);
    assert.equal((await remove()).status, 200);
    assert.equal((await remove()).status, 404);
  });

  it("does not order again when the request of a deleted order is repeated", async () => {
    const customer = await newCustomer();
    const product = await newProduct();
    const requestKey = "purchase-0000000004";
    await customer.add(product);
    const { _id } = (await customer.order(600, { requestKey })).body.data;
    await customer.cancel(_id);
    assert.equal((await customer.order(600, { requestKey })).body.data.status, "CANCELLED");
    assert.equal((await admin.call("DELETE", `/api/admin/orders/${_id}/delete`)).status, 200);

    await customer.add(product);
    const late = await customer.order(600, { requestKey });
    assert.equal(late.status, 409);
    assert.match(late.body.message, /was cancelled/);
    assert.equal((await customer.cart()).totalItems, 1);
    assert.deepEqual(await stock(product), [5, 3, 8]);
    assert.equal((await customer.order(600, { requestKey: "purchase-0000000005" })).status, 201);
  });
});
