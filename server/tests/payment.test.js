import assert from "node:assert/strict";
import { createHmac, randomUUID } from "node:crypto";
import { after as afterAll, before as beforeAll, beforeEach, describe, it } from "node:test";
import mongoose from "mongoose";
import { startApi } from "./helpers.js";

const KEYS = {
  RAZORPAY_KEY_ID: "rzp_test_key",
  RAZORPAY_SECRET: "test-key-secret",
  RAZORPAY_WEBHOOK_SECRET: "test-webhook-secret",
};
const ADDRESS = {
  firstName: "Asha", lastName: "Rao", streetAddress: "12 MG Road", city: "Pune", state: "Maharashtra",
  zipCode: "411001", mobile: "9876543210",
};
const sign = (text, secret = KEYS.RAZORPAY_SECRET) => createHmac("sha256", secret).update(text).digest("hex");

// Behaves like Razorpay: it holds, captures and refunds payments, and refuses what Razorpay refuses.
const gateway = { orders: new Map(), payments: new Map(), refunds: [], calls: [], count: 0 };
const refuse = (description) => ({ status: 400, body: { error: { description } } });
const answer = (method, path, body) => {
  const [, collection, id, action] = path.replace(/\?.*/, "").split("/");
  if (collection === "orders" && !id) {
    const order = { id: `order_${++gateway.count}`, ...body };
    gateway.orders.set(order.id, order);
    return { body: order };
  }
  if (collection === "orders") return { body: { items: [...gateway.payments.values()].filter((p) => p.order_id === id) } };
  const payment = gateway.payments.get(id);
  if (action === "capture") {
    if (payment.status !== "authorized") return refuse("This payment has already been captured.");
    if (body.amount !== payment.amount) return refuse("Capture amount must be equal to the amount authorized.");
    payment.status = "captured";
  }
  if (action === "refund") {
    if (body.amount > payment.amount - payment.amount_refunded) return refuse("The payment has been fully refunded already.");
    if (body.receipt && gateway.refunds.some((r) => r.payment_id === id && r.receipt === body.receipt)) {
      return refuse("Duplicate receipt found for this refund request.");
    }
    if (gateway.refundStatus !== "failed") payment.amount_refunded += body.amount;
    const refund = {
      id: `rfnd_${++gateway.count}`, payment_id: id, amount: body.amount, receipt: body.receipt ?? null,
      status: gateway.refundStatus,
    };
    gateway.refunds.push(refund);
    return { body: refund };
  }
  if (action === "refunds") {
    const query = new URLSearchParams(path.split("?")[1]);
    const [skip, size] = [Number(query.get("skip") ?? 0), Number(query.get("count") ?? 10)];
    return { body: { items: gateway.refunds.filter((r) => r.payment_id === id).slice(skip, skip + size) } };
  }
  return { body: payment };
};
const realFetch = globalThis.fetch;
const useGateway = () => {
  globalThis.fetch = async (url, options) => {
    if (!String(url).startsWith("https://api.razorpay.com/v1/")) return realFetch(url, options);
    const path = String(url).slice("https://api.razorpay.com/v1".length);
    gateway.calls.push(`${options.method} ${path.replace(/_\d+/g, "")}`);
    if (gateway.isDown) throw new TypeError("fetch failed");
    await gateway.before?.(options.method, path);
    const { status = 200, body } = answer(options.method, path, options.body && JSON.parse(options.body));
    return Response.json(structuredClone(body), { status });
  };
};

let api;
let stop;
let checkDuePayments;
let count = 0;
const Order = () => mongoose.model("orders");
const Product = () => mongoose.model("products");

beforeAll(async () => {
  useGateway();
  ({ api, stop } = await startApi(KEYS));
  ({ checkDuePayments } = await import("../src/services/payment.service.ts"));
});
beforeEach(() => Object.assign(gateway, { isDown: false, before: undefined, refundStatus: "processed", calls: [] }));
afterAll(async () => {
  globalThis.fetch = realFetch;
  await stop?.();
});

const newCustomer = async () => {
  const body = { firstName: "Asha", lastName: "Rao", email: `p${++count}@example.com`, password: "password123" };
  const token = (await api("POST", "/auth/signup", { body })).body.data.jwt;
  const call = (method, path, data) => api(method, path, { token, body: data });
  const addressId = (await call("POST", "/api/addresses", ADDRESS)).body.data._id;
  return { call, addressId, email: body.email };
};
const newProduct = () =>
  Product().create({
    title: "Kurta", description: "Cotton", brand: "Acme", color: "Green", imageUrl: "https://example.com/a.jpg",
    price: 1000, discountedPrice: 600, discountPercent: 40, quantity: 5, category: new mongoose.Types.ObjectId(),
    sizes: [{ name: "M", quantity: 5 }],
  });

// A customer with an online order that is waiting for payment.
const checkout = async (quantity = 2) => {
  const customer = await newCustomer();
  const product = await newProduct();
  const add = (size = quantity) =>
    customer.call("PUT", "/api/cart/add", { productId: product._id, size: "M", quantity: size });
  await add();
  const body = { addressId: customer.addressId, paymentMethod: "ONLINE", expectedTotal: 600 * quantity };
  const response = await customer.call("POST", "/api/orders", body);
  assert.equal(response.status, 201, JSON.stringify(response.body));
  const order = response.body.data;
  const path = `/api/orders/${order._id}`;
  return {
    ...customer, order, product, add,
    start: () => customer.call("POST", `/api/payments/${order._id}`),
    verify: (paymentId, signature, orderId = order._id) =>
      customer.call("POST", "/api/payments/verify", { orderId, paymentId, signature }),
    cancel: () => customer.call("PUT", `${path}/cancel`, {}),
    read: async () => (await customer.call("GET", path)).body.data,
    stock: async () => (await Product().findById(product._id)).quantity,
    bag: async () => (await customer.call("GET", "/api/cart")).body.data.totalItems,
  };
};
// What happens inside Razorpay's window. Gives the signature that the browser gets.
const pay = (order_id, change) => {
  const { amount, currency } = gateway.orders.get(order_id);
  const id = `pay_${++gateway.count}`.replace("_", "_T");
  const payment = { id, order_id, amount, currency, status: "authorized", amount_refunded: 0, method: "upi", ...change };
  gateway.payments.set(id, payment);
  return { id, payment, signature: sign(`${order_id}|${id}`) };
};
const started = async (quantity) => {
  const buyer = await checkout(quantity);
  const { checkout: window } = (await buyer.start()).body.data;
  return { ...buyer, gatewayOrderId: window.gatewayOrderId, window };
};
const makeDue = (order) => Order().updateOne({ _id: order._id }, { "payment.checkAt": new Date(0) });
const runCheck = async (order) => {
  if (order) await makeDue(order);
  await checkDuePayments();
};
const webhook = (payload, signature) => {
  const body = JSON.stringify({ payload });
  const headers = { "x-razorpay-signature": signature ?? sign(body, KEYS.RAZORPAY_WEBHOOK_SECRET) };
  return api("POST", "/api/payments/webhook", { body, headers });
};
const states = ({ status, paymentStatus }) => [status, paymentStatus];

describe("paying online", () => {
  it("places the order only after the money is taken", async () => {
    const buyer = await checkout();
    assert.deepEqual(states(buyer.order), ["PENDING", "PENDING"]);
    assert.deepEqual([await buyer.stock(), await buyer.bag()], [3, 0], "the stock is reserved");

    const { status, body } = await buyer.start();
    assert.equal(status, 200, JSON.stringify(body));
    const { gatewayOrderId, amount, currency, keyId, secondsLeft } = body.data.checkout;
    assert.deepEqual([amount, currency, keyId], [120000, "INR", KEYS.RAZORPAY_KEY_ID], "the discounted price in paise");
    assert.ok(secondsLeft > 800 && secondsLeft <= 900);
    assert.equal(gateway.orders.get(gatewayOrderId).payment.capture, "manual");
    assert.doesNotMatch(JSON.stringify(body), /secret/i);

    const { id, payment, signature } = pay(gatewayOrderId);
    const paid = await buyer.verify(id, signature);
    assert.equal(paid.status, 200, JSON.stringify(paid.body));
    assert.deepEqual(states(paid.body.data), ["PLACED", "PAID"]);
    assert.equal(paid.body.data.payment.method, "upi");
    assert.deepEqual(paid.body.data.statusHistory.map((entry) => entry.status), ["PENDING", "PLACED"]);
    assert.equal(payment.status, "captured");
  });

  it("offers cash as well, and says so before ordering", async () => {
    const customer = await newCustomer();
    const { data } = (await customer.call("POST", "/api/checkout/preview", {})).body;
    assert.deepEqual(data.paymentMethods, ["ONLINE", "COD"]);
  });

  it("uses one Razorpay order, also when two tabs ask at once", async () => {
    const buyer = await checkout();
    const answers = await Promise.all([buyer.start(), buyer.start()]);
    const ids = answers.map(({ body }) => body.data.checkout.gatewayOrderId);
    assert.equal(ids[0], ids[1]);
    assert.equal((await buyer.start()).body.data.checkout.gatewayOrderId, ids[0]);
  });

  it("counts one payment once when it is reported many times", async () => {
    const buyer = await started();
    const { id, payment, signature } = pay(buyer.gatewayOrderId);
    const results = await Promise.all([
      buyer.verify(id, signature), buyer.verify(id, signature), webhook({ payment: { entity: payment } }), buyer.start(),
    ]);
    assert.deepEqual(results.map(({ status }) => status), [200, 200, 200, 200]);
    const order = await buyer.read();
    assert.deepEqual(states(order), ["PLACED", "PAID"]);
    assert.equal(order.statusHistory.length, 2);
    assert.equal(gateway.refunds.filter((refund) => refund.payment_id === id).length, 0);
  });

  it("finds a payment when the customer comes back to pay again", async () => {
    const buyer = await started();
    pay(buyer.gatewayOrderId);
    const { data } = (await buyer.start()).body;
    assert.deepEqual([data.checkout, ...states(data.order)], [null, "PLACED", "PAID"]);
  });

  it("allows another try after a failed payment", async () => {
    const buyer = await started();
    pay(buyer.gatewayOrderId, { status: "failed" });
    assert.equal((await buyer.start()).body.data.checkout.gatewayOrderId, buyer.gatewayOrderId);
    const { id, signature } = pay(buyer.gatewayOrderId);
    assert.equal((await buyer.verify(id, signature)).body.data.status, "PLACED");
  });

  it("is packed and delivered like any other order, and stays paid", async () => {
    const buyer = await started();
    const { id, signature } = pay(buyer.gatewayOrderId);
    const admin = await newCustomer();
    await mongoose.model("users").updateOne({ email: admin.email }, { role: "ADMIN" });
    const confirm = () => admin.call("PUT", `/api/admin/orders/${buyer.order._id}/confirmed`);
    assert.equal((await confirm()).status, 409, "not before it is paid");
    const cancelled = await admin.call("PUT", `/api/admin/orders/${buyer.order._id}/cancel`, { reason: "No stock" });
    assert.equal(cancelled.status, 409, "the shop does not cancel while the customer pays");
    await buyer.verify(id, signature);
    const { data } = (await confirm()).body;
    assert.deepEqual([...states(data), data.gatewayPaymentId], ["CONFIRMED", "PAID", id]);
    assert.equal((await buyer.read()).gatewayPaymentId, undefined);
  });
});

describe("cheating", () => {
  it("refuses a payment that belongs to another order", async () => {
    const cheap = await started(1);
    const { id, signature } = pay(cheap.gatewayOrderId);
    const expensive = await started(3);
    assert.equal((await expensive.verify(id, signature)).status, 400);
    assert.equal((await expensive.verify(id, sign(`${expensive.gatewayOrderId}|${id}`, "guess"))).status, 400);
    assert.equal((await expensive.read()).status, "PENDING");
  });

  it("does not trust a signature alone: the amount, the currency and the status must be right", async () => {
    for (const wrong of [{ amount: 100 }, { currency: "USD" }, { status: "failed" }, { status: "created" }]) {
      const buyer = await started();
      const { id, signature } = pay(buyer.gatewayOrderId, wrong);
      const { status, body } = await buyer.verify(id, signature);
      assert.deepEqual([status, body.data.status], [200, "PENDING"], JSON.stringify(wrong));
    }
  });

  it("keeps other customers and visitors out", async () => {
    const buyer = await started();
    const other = await newCustomer();
    const { id, signature } = pay(buyer.gatewayOrderId);
    const body = { orderId: buyer.order._id, paymentId: id, signature };
    assert.equal((await other.call("POST", `/api/payments/${buyer.order._id}`)).status, 404);
    assert.equal((await other.call("POST", "/api/payments/verify", body)).status, 404);
    assert.equal((await api("POST", "/api/payments/verify", { body })).status, 401);
    assert.equal((await buyer.call("POST", "/api/payments/verify", { ...body, paymentId: "../orders" })).status, 400);
    assert.equal((await buyer.call("POST", "/api/payments/nonsense")).status, 400);
  });

  it("refuses to pay online for a cash order", async () => {
    const customer = await newCustomer();
    const product = await newProduct();
    await customer.call("PUT", "/api/cart/add", { productId: product._id, size: "M", quantity: 1 });
    const body = { addressId: customer.addressId, paymentMethod: "COD", expectedTotal: 600 };
    const { data } = (await customer.call("POST", "/api/orders", body)).body;
    assert.equal(data.payment, null);
    assert.equal((await customer.call("POST", `/api/payments/${data._id}`)).status, 409);
  });
});

describe("orders that are not paid", () => {
  it("ends them after some time, and gives back the stock and the bag", async () => {
    const buyer = await started();
    await checkDuePayments();
    assert.equal((await buyer.read()).status, "PENDING", "not before the time is over");
    await runCheck(buyer.order);
    const order = await buyer.read();
    assert.deepEqual(states(order), ["CANCELLED", "CANCELLED"]);
    assert.deepEqual(order.cancellation, { by: "SYSTEM", reason: "The payment was not completed in time" });
    assert.deepEqual([await buyer.stock(), await buyer.bag()], [5, 2]);
    assert.equal((await buyer.start()).body.data.checkout, null);

    await runCheck(buyer.order);
    assert.equal((await Order().findById(order._id)).payment.checkAt, null, "nothing is left to check");
    assert.deepEqual([await buyer.stock(), await buyer.bag()], [5, 2], "only once");
  });

  it("ends them when the customer never opened the payment", async () => {
    const buyer = await checkout();
    await runCheck(buyer.order);
    assert.equal((await buyer.read()).status, "CANCELLED");
    assert.deepEqual(gateway.calls, []);
  });

  it("does not take a payment after the time is over", async () => {
    const buyer = await started();
    await Order().updateOne({ _id: buyer.order._id }, { "payment.expiresAt": new Date(0) });
    assert.equal((await buyer.start()).status, 409);
  });

  it("keeps an order that was paid while nobody looked", async () => {
    const buyer = await started();
    pay(buyer.gatewayOrderId);
    await runCheck(buyer.order);
    assert.deepEqual(states(await buyer.read()), ["PLACED", "PAID"]);
  });

  it("waits when Razorpay cannot be reached, because the order may be paid", async () => {
    const buyer = await started();
    const { id, signature } = pay(buyer.gatewayOrderId);
    gateway.isDown = true;
    assert.equal((await buyer.verify(id, signature)).status, 502);
    await runCheck(buyer.order);
    assert.equal((await buyer.read()).status, "PENDING");
    gateway.isDown = false;
    await runCheck(buyer.order);
    assert.equal((await buyer.read()).status, "PLACED");
  });

  it("gives the items back when the customer cancels, but does not change what is in the bag now", async () => {
    const buyer = await started();
    await buyer.add(1);
    assert.equal((await buyer.cancel()).body.data.status, "CANCELLED");
    assert.deepEqual([await buyer.stock(), await buyer.bag()], [5, 1]);
  });

  it("never takes the money for a cancelled order", async () => {
    const buyer = await started();
    await buyer.cancel();
    const { id, payment, signature } = pay(buyer.gatewayOrderId);
    await buyer.verify(id, signature);
    await webhook({ payment: { entity: payment } });
    await runCheck(buyer.order);
    assert.equal(payment.status, "authorized", "Razorpay sends it back by itself");
    assert.deepEqual(states(await buyer.read()), ["CANCELLED", "CANCELLED"]);
  });
});

describe("online orders with a coupon", () => {
  const withCoupon = async () => {
    const customer = await newCustomer();
    const product = await newProduct();
    const code = `PAY${++count}XX`;
    await mongoose.model("coupons").create({ code, kind: "AMOUNT", value: 100, minTotal: 500, startsOn: "2026-01-01" });
    await customer.call("PUT", "/api/cart/add", { productId: product._id, size: "M", quantity: 1 });
    await customer.call("PUT", "/api/cart/coupon", { code });
    const body = { addressId: customer.addressId, paymentMethod: "ONLINE", expectedTotal: 500 };
    const { status, body: answer } = await customer.call("POST", "/api/orders", body);
    assert.equal(status, 201, JSON.stringify(answer));
    const uses = async () => (await mongoose.model("coupons").findOne({ code })).usedCount;
    return { ...customer, code, uses, order: answer.data };
  };

  it("asks Razorpay for the price after the coupon", async () => {
    const { call, order } = await withCoupon();
    const { checkout } = (await call("POST", `/api/payments/${order._id}`)).body.data;
    assert.equal(gateway.orders.get(checkout.gatewayOrderId).amount, 50000);
  });

  it("gives the coupon and the items back when the order is not paid", async () => {
    const { call, order, code, uses } = await withCoupon();
    assert.equal(await uses(), 1);
    await call("PUT", `/api/orders/${order._id}/cancel`, {});
    assert.equal(await uses(), 0);
    const bag = (await call("GET", "/api/cart")).body.data;
    assert.deepEqual([bag.coupon.code, bag.coupon.discount, bag.totalDiscountedPrice], [code, 100, 500]);
  });
});

describe("refunds", () => {
  const paidOrder = async () => {
    const buyer = await started();
    const { id, payment, signature } = pay(buyer.gatewayOrderId);
    await buyer.verify(id, signature);
    return { ...buyer, payment };
  };

  it("sends everything back when a paid order is cancelled", async () => {
    const buyer = await paidOrder();
    assert.deepEqual(states((await buyer.cancel()).body.data), ["CANCELLED", "REFUND_PENDING"]);
    await checkDuePayments();
    const order = await buyer.read();
    assert.equal(order.paymentStatus, "REFUNDED");
    assert.ok(order.payment.refundedAt);
    assert.equal(buyer.payment.amount_refunded, 120000);
    assert.deepEqual([await buyer.stock(), await buyer.bag()], [5, 0], "a placed order does not come back to the bag");
  });

  it("tries again after a failure, and never refunds twice", async () => {
    const buyer = await paidOrder();
    await buyer.cancel();
    gateway.isDown = true;
    await checkDuePayments();
    assert.equal((await buyer.read()).paymentStatus, "REFUND_PENDING");
    gateway.isDown = false;
    gateway.refundStatus = "pending";
    await runCheck(buyer.order);
    await runCheck(buyer.order);
    assert.equal((await buyer.read()).paymentStatus, "REFUND_PENDING", "until Razorpay has sent it");
    const refunds = gateway.refunds.filter((refund) => refund.payment_id === buyer.payment.id);
    assert.equal(refunds.length, 1);

    refunds[0].status = "processed";
    assert.equal((await webhook({ refund: { entity: refunds[0] }, payment: { entity: buyer.payment } })).status, 200);
    assert.equal((await buyer.read()).paymentStatus, "REFUNDED");
  });

  it("refunds a payment that was taken in the moment of cancelling", async () => {
    const buyer = await started();
    const { id, payment, signature } = pay(buyer.gatewayOrderId);
    gateway.before = async (method, path) => {
      if (path.endsWith("/capture")) await buyer.cancel();
    };
    const { data } = (await buyer.verify(id, signature)).body;
    assert.deepEqual(states(data), ["CANCELLED", "REFUND_PENDING"]);
    await checkDuePayments();
    assert.equal((await buyer.read()).paymentStatus, "REFUNDED");
    assert.equal(payment.amount_refunded, payment.amount);
  });

  it("does not let an order be deleted that was paid", async () => {
    const buyer = await paidOrder();
    const admin = await newCustomer();
    await mongoose.model("users").updateOne({ email: admin.email }, { role: "ADMIN" });
    await buyer.cancel();
    const remove = () => admin.call("DELETE", `/api/admin/orders/${buyer.order._id}/delete`);
    assert.equal((await remove()).status, 409);
    await checkDuePayments();
    assert.equal((await remove()).status, 409);
  });
});

describe("returning a part of a paid order", () => {
  const SHIPMENT = { courier: "Delhivery", trackingNumber: "DL-12345", expectedDelivery: "2099-01-05" };
  let checkDueRefunds;
  let shop;
  beforeAll(async () => {
    ({ checkDueRefunds } = await import("../src/services/refund.service.ts"));
    shop = await newCustomer();
    await mongoose.model("users").updateOne({ email: shop.email }, { role: "ADMIN" });
  });

  // A paid and delivered order of two pieces, of which the shop has received one back.
  const received = async () => {
    const buyer = await started();
    const { id } = pay(buyer.gatewayOrderId);
    await buyer.read();
    await buyer.start();
    for (const [step, body] of [["confirmed"], ["ship", SHIPMENT], ["out-for-delivery"], ["deliver"]]) {
      assert.equal((await shop.call("PUT", `/api/admin/orders/${buyer.order._id}/${step}`, body)).status, 200);
    }
    const path = `/api/orders/${buyer.order._id}/returns`;
    const giveBack = async () => {
      const [item] = buyer.order.items;
      const made = await buyer.call("POST", path, {
        kind: "REFUND", reason: "CHANGED_MIND", items: [{ itemId: item._id, quantity: 1 }], requestKey: randomUUID(),
      });
      assert.equal(made.status, 201, JSON.stringify(made.body));
      const { _id } = made.body.data;
      const act = (step, body) => shop.call("PUT", `/api/admin/returns/${_id}/${step}`, body);
      assert.equal((await act("approve", { courier: "Delhivery", pickupOn: "2099-01-05" })).status, 200);
      // Nothing is sent back before the items are here.
      await checkDueRefunds();
      assert.equal((await act("receive", { restock: true })).body.data.nextStep, null);
      assert.equal((await act("refund", { reference: "UTR123456" })).status, 409);
      return {
        read: async () => (await buyer.call("GET", path)).body.data.find((found) => found._id === _id),
        due: () => mongoose.model("returns").updateOne({ _id }, { "refund.checkAt": new Date(0) }),
      };
    };
    return { ...buyer, giveBack, sent: () => gateway.refunds.filter((r) => r.payment_id === id), paymentId: id };
  };

  it("sends back only that part, and the rest with the last piece", async () => {
    const buyer = await received();
    const first = await buyer.giveBack();
    assert.equal(buyer.sent().length, 0);
    await checkDueRefunds();
    const found = await first.read();
    assert.deepEqual([found.status, found.refund.method, found.refund.reference], ["COMPLETED", "ONLINE", buyer.sent()[0].id]);
    assert.deepEqual(buyer.sent().map(({ amount }) => amount), [60000]);
    await buyer.giveBack();
    await checkDueRefunds();
    assert.deepEqual(buyer.sent().map(({ amount }) => amount), [60000, 60000]);
    assert.deepEqual(states(await buyer.read()), ["DELIVERED", "PAID"]);
  });

  it("never sends it twice when the answer was lost", async () => {
    const buyer = await received();
    const back = await buyer.giveBack();
    const real = globalThis.fetch;
    globalThis.fetch = async (url, options) => {
      const response = await real(url, options);
      if (options?.method === "POST" && String(url).endsWith("/refund")) throw new TypeError("connection lost");
      return response;
    };
    await checkDueRefunds();
    globalThis.fetch = real;
    assert.equal((await back.read()).status, "RECEIVED");
    await back.due();
    await checkDueRefunds();
    assert.equal((await back.read()).status, "COMPLETED");
    assert.equal(buyer.sent().length, 1);
  });

  it("finds its refund behind many others", async () => {
    const buyer = await received();
    const back = await buyer.giveBack();
    const { returnNumber } = await back.read();
    const old = { payment_id: buyer.paymentId, amount: 1, status: "processed" };
    for (let i = 0; i < 100; i++) gateway.refunds.push({ ...old, id: `rfnd_old${i}`, receipt: null });
    gateway.refunds.push({ ...old, id: "rfnd_found", receipt: returnNumber });
    await checkDueRefunds();
    assert.equal((await back.read()).refund.reference, "rfnd_found");
    assert.equal(buyer.sent().length, 101);
  });

  it("waits for a slow refund, and repeats one that failed", async () => {
    const buyer = await received();
    const back = await buyer.giveBack();
    gateway.refundStatus = "failed";
    await checkDueRefunds();
    assert.equal((await back.read()).status, "RECEIVED");
    gateway.refundStatus = "pending";
    await back.due();
    await checkDueRefunds();
    assert.equal((await back.read()).status, "RECEIVED");
    assert.equal(buyer.sent().length, 2);
    // Razorpay tells us when it is done.
    buyer.sent()[1].status = "processed";
    assert.equal((await webhook({ refund: { entity: { payment_id: buyer.paymentId } } })).status, 200);
    assert.equal((await back.read()).status, "COMPLETED");
    assert.equal(buyer.sent().length, 2);
  });
});

describe("the webhook", () => {
  it("records a payment after the customer closed the page", async () => {
    const buyer = await started();
    const { payment } = pay(buyer.gatewayOrderId);
    const { status, body } = await webhook({ payment: { entity: payment } });
    assert.equal(status, 200, JSON.stringify(body));
    assert.deepEqual(states(await buyer.read()), ["PLACED", "PAID"]);
  });

  it("refuses a message that Razorpay did not sign", async () => {
    const buyer = await started();
    const payload = { payment: { entity: { order_id: buyer.gatewayOrderId, status: "captured" } } };
    for (const signature of ["", "nonsense", sign(JSON.stringify({ payload }))]) {
      assert.equal((await webhook(payload, signature)).status, 400, signature);
    }
    assert.equal((await webhook(payload)).status, 200, "a signed lie still changes nothing");
    assert.equal((await buyer.read()).status, "PENDING");
  });

  it("accepts messages about things it does not know", async () => {
    assert.equal((await webhook({ payment: { entity: { order_id: "order_unknown" } } })).status, 200);
    assert.equal((await webhook({ refund: { entity: { payment_id: "pay_unknown" } } })).status, 200);
    assert.equal((await webhook({})).status, 200);
  });

  it("asks Razorpay to send again when it could not be handled", async () => {
    const buyer = await started();
    const { payment } = pay(buyer.gatewayOrderId);
    gateway.isDown = true;
    assert.equal((await webhook({ payment: { entity: payment } })).status, 502);
  });
});
