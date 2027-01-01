import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after as afterAll, before as beforeAll, describe, it } from "node:test";
import mongoose from "mongoose";
import { startApi } from "./helpers.js";

const ADDRESS = {
  firstName: "Asha", lastName: "Rao", streetAddress: "12 MG Road", city: "Pune", state: "Maharashtra",
  zipCode: "411001", mobile: "9876543210",
};
const SHIPMENT = { courier: "Delhivery", trackingNumber: "DL-12345", expectedDelivery: "2099-01-05" };
const PICKUP = { courier: "Delhivery", pickupOn: "2099-01-05" };
const DAY_MS = 24 * 60 * 60 * 1000;
const today = () => new Date(Date.now() + 5.5 * 60 * 60 * 1000).toISOString().slice(0, 10);

let api;
let stop;
let admin;
let count = 0;
const model = (name) => mongoose.model(name);

const signup = async () => {
  const body = { firstName: "Asha", lastName: "Test", email: `r${++count}@example.com`, password: "password123" };
  const token = (await api("POST", "/auth/signup", { body })).body.data.jwt;
  const call = (method, path, data) => api(method, path, { token, body: data });
  const addressId = (await call("POST", "/api/addresses", ADDRESS)).body.data._id;
  return { call, addressId, email: body.email };
};
const newProduct = (discountedPrice = 600) =>
  model("products").create({
    title: "Kurta", description: "Cotton", brand: "Acme", color: "Green", imageUrl: "https://example.com/a.jpg",
    price: 1000, discountedPrice, discountPercent: 40, quantity: 20, category: new mongoose.Types.ObjectId(),
    sizes: [{ name: "M", quantity: 10 }, { name: "L", quantity: 10 }],
  });
const stock = async (product, size = "M") =>
  (await model("products").findById(product._id)).sizes.find(({ name }) => name === size).quantity;

const shop = async (id, action, body, status = 200) => {
  const response = await admin.call("PUT", `/api/admin/returns/${id}/${action}`, body);
  assert.equal(response.status, status, JSON.stringify(response.body));
  return response.body.data;
};

// A customer with a delivered cash order. "lines" are [product, quantity].
const delivered = async (lines, coupon) => {
  const customer = await signup();
  for (const [product, quantity] of lines) {
    await customer.call("PUT", "/api/cart/add", { productId: product._id, size: "M", quantity });
  }
  if (coupon) assert.equal((await customer.call("PUT", "/api/cart/coupon", { code: coupon })).status, 200);
  const { totalDiscountedPrice: expectedTotal } = (await customer.call("GET", "/api/cart")).body.data;
  const placed = await customer.call("POST", "/api/orders", {
    addressId: customer.addressId, paymentMethod: "COD", expectedTotal,
  });
  assert.equal(placed.status, 201, JSON.stringify(placed.body));
  const { _id } = placed.body.data;
  for (const [step, body] of [["confirmed"], ["ship", SHIPMENT], ["out-for-delivery"], ["deliver"]]) {
    assert.equal((await admin.call("PUT", `/api/admin/orders/${_id}/${step}`, body)).status, 200);
  }
  const path = `/api/orders/${_id}`;
  const read = async () => (await customer.call("GET", path)).body.data;
  const order = await read();
  // "pieces" are quantities, in the order of the items.
  const lineFor = (pieces) =>
    pieces.flatMap((quantity, index) => (quantity ? [{ itemId: order.items[index]._id, quantity }] : []));
  const ask = (pieces, change) =>
    customer.call("POST", `${path}/returns`, {
      kind: "REFUND", reason: "CHANGED_MIND", items: lineFor(pieces), upiId: "asha@okbank", requestKey: randomUUID(),
      ...change,
    });
  const request = async (...args) => {
    const response = await ask(...args);
    assert.equal(response.status, 201, JSON.stringify(response.body));
    return response.body.data;
  };
  return {
    ...customer, order, path, read, ask, request, lineFor,
    cancel: (id) => customer.call("PUT", `/api/returns/${id}/cancel`),
    preview: async (pieces) =>
      (await customer.call("POST", `${path}/returns/preview`, { items: lineFor(pieces) })).body.data.refundAmount,
    setDelivered: (date) => model("orders").updateOne({ _id }, { deliveredAt: date }),
  };
};

beforeAll(async () => {
  ({ api, stop } = await startApi());
  admin = await signup();
  await model("users").updateOne({ email: admin.email }, { role: "ADMIN" });
});
afterAll(() => stop?.());

describe("a refund for a cash order", () => {
  it("goes from the request to the money", async () => {
    const product = await newProduct();
    const buyer = await delivered([[product, 3]]);
    assert.equal(buyer.order.items[0].returnable, 3);
    assert.equal(await stock(product), 7);
    assert.equal(await buyer.preview([2]), 1200);

    const made = await buyer.request([2], { note: "Too thin" });
    assert.match(made.returnNumber, /^RT-\d+$/);
    assert.deepEqual([made.status, made.refund.amount, made.refund.upiId], ["REQUESTED", 1200, "asha@okbank"]);
    const [item] = (await buyer.read()).items;
    assert.deepEqual([item.inReturn, item.returnable], [2, 1]);

    const approved = await shop(made._id, "approve", PICKUP);
    assert.deepEqual([approved.status, approved.nextStep], ["APPROVED", "RECEIVE"]);
    assert.equal(approved.address.city, "Pune");
    const received = await shop(made._id, "receive", { restock: true });
    assert.deepEqual([received.status, received.nextStep, received.isRestocked], ["RECEIVED", "REFUND", true]);
    assert.equal(await stock(product), 9);
    const done = await shop(made._id, "refund", { reference: "UTR123456" });
    assert.deepEqual([done.status, done.nextStep, done.refund.reference], ["COMPLETED", null, "UTR123456"]);

    const [own] = (await buyer.call("GET", `${buyer.path}/returns`)).body.data;
    assert.equal(own.status, "COMPLETED");
    assert.ok(own.refund.refundedAt);
    for (const secret of ["nextStep", "isRestocked", "customer"]) assert.equal(secret in own, false);
    assert.equal((await buyer.read()).paymentStatus, "PAID");
  });

  it("does not put damaged items back into stock", async () => {
    const product = await newProduct();
    const buyer = await delivered([[product, 1]]);
    const { _id } = await buyer.request([1], { reason: "DAMAGED" });
    await shop(_id, "approve", PICKUP);
    await shop(_id, "receive", { restock: false });
    assert.equal(await stock(product), 9);
  });

  it("says so when the size to put back no longer exists", async () => {
    const product = await newProduct();
    const buyer = await delivered([[product, 1]]);
    const { _id } = await buyer.request([1]);
    await shop(_id, "approve", PICKUP);
    await model("products").updateOne({ _id: product._id }, { $pull: { sizes: { name: "M" } } });
    const refused = await admin.call("PUT", `/api/admin/returns/${_id}/receive`, { restock: true });
    assert.equal(refused.status, 400);
    assert.match(refused.body.message, /no longer has the size M/);
    assert.equal((await admin.call("GET", `/api/admin/returns/${_id}`)).body.data.status, "APPROVED");
    assert.equal((await shop(_id, "receive", { restock: false })).isRestocked, false);
  });

  it("needs to know where the money goes", async () => {
    const buyer = await delivered([[await newProduct(), 1]]);
    const response = await buyer.ask([1], { upiId: undefined });
    assert.equal(response.status, 400);
    assert.equal(response.body.errors[0].field, "upiId");
    assert.equal((await buyer.ask([1], { upiId: "not a upi id" })).status, 400);
  });

  it("gives back exactly what was paid after a coupon, piece by piece", async () => {
    const terms = {
      kind: "AMOUNT", value: 100, maxDiscount: null, minTotal: 200, startsOn: "2026-01-01", endsOn: null, maxUses: null,
      maxUsesPerCustomer: null, isFirstOrderOnly: false, isPublic: false, isActive: true,
    };
    await admin.call("POST", "/api/admin/coupons", { code: "MINUS100", ...terms });
    const buyer = await delivered([[await newProduct(333), 2], [await newProduct(199), 1]], "MINUS100");
    const paid = buyer.order.totalDiscountedPrice;
    assert.equal(paid, 765);
    assert.equal(await buyer.preview([2, 1]), paid);

    const first = await buyer.request([1, 0]);
    // 333 of 865 rupees, so 333 / 865 of what was paid.
    assert.equal(first.refund.amount, 294);
    const second = await buyer.request([1, 0]);
    const third = await buyer.request([0, 1]);
    const sum = (list) => list.reduce((total, { refund }) => total + refund.amount, 0);
    assert.equal(sum([first, second, third]), paid);

    // Also when one of them is taken back and asked for again.
    assert.equal((await buyer.cancel(first._id)).status, 200);
    assert.equal(sum([await buyer.request([1, 0]), second, third]), paid);
  });

  it("gives back the same in whatever groups the pieces come", async () => {
    const terms = {
      kind: "AMOUNT", value: 1, maxDiscount: null, minTotal: 200, startsOn: "2026-01-01", endsOn: null, maxUses: null,
      maxUsesPerCustomer: null, isFirstOrderOnly: false, isPublic: false, isActive: true,
    };
    await admin.call("POST", "/api/admin/coupons", { code: "MINUS1", ...terms });
    const buyer = await delivered([[await newProduct(100), 9], [await newProduct(2), 2]], "MINUS1");
    const paid = buyer.order.totalDiscountedPrice;
    assert.equal(paid, 903);
    const made = [];
    for (const pieces of [...Array(9).fill([1, 0]), [0, 1], [0, 1]]) made.push(await buyer.request(pieces));
    assert.equal(made.reduce((sum, { refund }) => sum + refund.amount, 0), paid);
    for (const { _id } of made.slice(0, 10)) assert.equal((await buyer.cancel(_id)).status, 200);

    const [last] = made.slice(-1);
    const nine = await buyer.request([9, 0]);
    assert.deepEqual([nine.refund.amount, last.refund.amount, await buyer.preview([0, 1])], [899, 2, 2]);
  });
});

describe("a replacement", () => {
  it("reserves the new size, and is sent like an order", async () => {
    const product = await newProduct();
    const buyer = await delivered([[product, 1]]);
    const options = (await buyer.call("GET", `${buyer.path}/returns/options`)).body.data;
    assert.equal(options.refundMethod, "UPI");
    assert.deepEqual(options.items[0].sizes, [{ name: "M", quantity: 9 }, { name: "L", quantity: 10 }]);

    const items = [{ ...buyer.lineFor([1])[0], newSize: "l" }];
    const made = await buyer.request([1], { kind: "REPLACEMENT", reason: "WRONG_SIZE", items, upiId: undefined });
    assert.deepEqual([made.refund, made.items[0].newSize], [null, "L"]);
    assert.equal(await stock(product, "L"), 9);

    await shop(made._id, "approve", PICKUP);
    await shop(made._id, "ship", SHIPMENT, 409);
    assert.equal((await shop(made._id, "receive", { restock: true })).nextStep, "SHIP");
    assert.equal(await stock(product), 10);
    await shop(made._id, "refund", { reference: "UTR123456" }, 409);
    assert.equal((await shop(made._id, "ship", SHIPMENT)).shipment.trackingNumber, "DL-12345");
    assert.equal((await shop(made._id, "deliver")).status, "COMPLETED");
    assert.equal(await stock(product, "L"), 9);
  });

  it("is refused when it is out of stock, and nothing is marked", async () => {
    const product = await newProduct();
    const buyer = await delivered([[product, 1]]);
    await model("products").updateOne({ _id: product._id, "sizes.name": "L" }, { "sizes.$.quantity": 0 });
    const items = [{ ...buyer.lineFor([1])[0], newSize: "L" }];
    assert.equal((await buyer.ask([1], { kind: "REPLACEMENT", items })).status, 409);
    assert.equal((await buyer.read()).items[0].returnable, 1);
  });

  it("gives the reserved pieces free when it is cancelled or rejected", async () => {
    const product = await newProduct();
    const buyer = await delivered([[product, 2]]);
    const first = await buyer.request([1], { kind: "REPLACEMENT" });
    const second = await buyer.request([1], { kind: "REPLACEMENT" });
    assert.equal(await stock(product), 6);
    assert.equal((await buyer.cancel(first._id)).body.data.status, "CANCELLED");
    const rejected = await shop(second._id, "reject", { reason: "The item was worn" });
    assert.equal(rejected.rejectedBecause, "The item was worn");
    assert.equal(await stock(product), 8);
    // The cancelled piece can be returned again. The rejected one cannot.
    const [item] = (await buyer.read()).items;
    assert.deepEqual([item.inReturn, item.returnable], [1, 1]);
  });
});

describe("what can be returned", () => {
  it("is open for seven days after the delivery, in Indian days", async () => {
    const buyer = await delivered([[await newProduct(), 1]]);
    const startOfToday = Date.parse(`${today()}T00:00:00+05:30`);
    await buyer.setDelivered(new Date(startOfToday - 7 * DAY_MS));
    const last = await buyer.read();
    assert.deepEqual([last.returnUntil, last.items[0].returnable], [today(), 1]);
    await buyer.setDelivered(new Date(startOfToday - 7 * DAY_MS - 1));
    assert.equal((await buyer.read()).items[0].returnable, 0);
    assert.equal((await buyer.ask([1])).status, 409);
  });

  it("starts with the delivery", async () => {
    const buyer = await delivered([[await newProduct(), 1]]);
    await model("orders").updateOne({ _id: buyer.order._id }, { status: "SHIPPED" });
    assert.equal((await buyer.ask([1])).status, 409);
  });

  it("is each piece once, also when two requests come together", async () => {
    const buyer = await delivered([[await newProduct(), 2]]);
    assert.equal((await buyer.ask([3])).status, 409);
    const answers = await Promise.all([buyer.ask([2]), buyer.ask([2])]);
    assert.deepEqual(answers.map(({ status }) => status).sort(), [201, 409]);
    assert.equal((await buyer.read()).items[0].inReturn, 2);
  });

  it("makes one return when the same request is sent again", async () => {
    const buyer = await delivered([[await newProduct(), 2]]);
    const requestKey = randomUUID();
    const answers = await Promise.all([1, 2, 3].map(() => buyer.request([1], { requestKey })));
    assert.equal(new Set(answers.map(({ _id }) => _id)).size, 1);
    assert.equal((await buyer.read()).items[0].inReturn, 1);
  });

  it("refuses wrong requests", async () => {
    const buyer = await delivered([[await newProduct(), 2]]);
    const [line] = buyer.lineFor([1]);
    const wrong = [
      { kind: "GIFT" }, { reason: "BORED" }, { items: [] }, { items: [line, line] }, { requestKey: undefined },
      { items: [{ ...line, quantity: 0 }] }, { items: [{ ...line, quantity: 1.5 }] },
    ];
    for (const change of wrong) assert.equal((await buyer.ask([1], change)).status, 400, JSON.stringify(change));
    // One id, written in two ways.
    const twice = [line, { ...line, itemId: line.itemId.toUpperCase() }];
    assert.equal((await buyer.ask([1], { items: twice })).status, 400);
    assert.equal((await buyer.call("POST", `${buyer.path}/returns/preview`, { items: twice })).status, 400);
    const other = { itemId: String(new mongoose.Types.ObjectId()), quantity: 1 };
    assert.equal((await buyer.ask([1], { items: [other] })).status, 404);
  });
});

describe("who may do what", () => {
  it("keeps other customers out", async () => {
    const buyer = await delivered([[await newProduct(), 1]]);
    const { _id } = await buyer.request([1]);
    const other = await signup();
    for (const [method, path, body] of [
      ["GET", `${buyer.path}/returns`], ["GET", `${buyer.path}/returns/options`],
      ["POST", `${buyer.path}/returns/preview`, { items: buyer.lineFor([1]) }], ["PUT", `/api/returns/${_id}/cancel`],
    ]) assert.equal((await other.call(method, path, body)).status, 404, path);
    assert.equal((await api("GET", `${buyer.path}/returns`)).status, 401);
    for (const path of ["", "/counts", `/${_id}`]) {
      assert.equal((await buyer.call("GET", `/api/admin/returns${path}`)).status, 403);
    }
    assert.equal((await buyer.call("PUT", `/api/admin/returns/${_id}/refund`, { reference: "UTR1" })).status, 403);
  });

  it("lets the customer cancel until the day of the pickup", async () => {
    const buyer = await delivered([[await newProduct(), 2]]);
    const early = await buyer.request([1]);
    assert.equal((await shop(early._id, "approve", PICKUP)).canCancel, true);
    assert.equal((await buyer.cancel(early._id)).status, 200);
    const late = await buyer.request([1]);
    await shop(late._id, "approve", PICKUP);
    // The courier can come on another day.
    assert.equal((await shop(late._id, "approve", { ...PICKUP, pickupOn: today() })).canCancel, false);
    assert.equal((await buyer.cancel(late._id)).status, 409);
  });

  it("allows only the next step", async () => {
    const buyer = await delivered([[await newProduct(), 1]]);
    const { _id } = await buyer.request([1]);
    await shop(_id, "receive", { restock: true }, 409);
    await shop(_id, "refund", { reference: "UTR123456" }, 409);
    await shop(_id, "deliver", undefined, 409);
    await shop(_id, "approve", { ...PICKUP, pickupOn: "2020-01-01" }, 400);
    await shop(_id, "reject", { reason: "" }, 400);
    await shop(_id, "approve", PICKUP);
    const both = await Promise.all(
      [1, 2].map(() => admin.call("PUT", `/api/admin/returns/${_id}/receive`, { restock: true }))
    );
    assert.deepEqual(both.map(({ status }) => status).sort(), [200, 409]);
    await shop(_id, "reject", { reason: "Too late" }, 409);
    await shop(String(new mongoose.Types.ObjectId()), "deliver", undefined, 404);
  });

  it("gives the shop a list, a search and counts", async () => {
    const buyer = await delivered([[await newProduct(), 1]]);
    const made = await buyer.request([1]);
    const find = async (query) => (await admin.call("GET", `/api/admin/returns?${query}`)).body.data.content;
    assert.equal((await find("status=REQUESTED"))[0]._id, made._id);
    for (const query of [
      `email=${buyer.email}`, `orderNumber=${made.orderNumber}`, `returnNumber=${made.returnNumber.toLowerCase()}`,
      `orderId=${buyer.order._id}`,
    ]) assert.deepEqual((await find(query)).map(({ _id }) => _id), [made._id], query);
    assert.deepEqual(await find("email=nobody@example.com"), []);
    assert.ok((await admin.call("GET", "/api/admin/returns/counts")).body.data.REQUESTED >= 1);
    assert.equal((await admin.call("GET", "/api/admin/returns?status=NO")).status, 400);
    assert.equal((await admin.call("GET", `/api/admin/returns/${made._id}`)).body.data.customer.email, buyer.email);
  });
});
