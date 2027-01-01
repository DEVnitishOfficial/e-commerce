import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import mongoose from "mongoose";
import { startApi } from "./helpers.js";

const ADDRESS = {
  firstName: "Asha", lastName: "Rao", streetAddress: "12 MG Road", city: "Pune", state: "Maharashtra",
  zipCode: "411001", mobile: "9876543210",
};
const TERMS = {
  kind: "PERCENT", value: 10, maxDiscount: null, minTotal: 0, startsOn: "2026-01-01", endsOn: null, maxUses: null,
  maxUsesPerCustomer: null, isFirstOrderOnly: false, isPublic: true, isActive: true,
};
const MISSING_ID = "507f1f77bcf86cd799439011";
let api;
let stop;
let shop;
let count = 0;

before(async () => {
  ({ api, stop } = await startApi());
  shop = await newCustomer();
  await mongoose.model("users").updateOne({ email: shop.email }, { role: "ADMIN" });
});
after(() => stop?.());

const Coupon = () => mongoose.model("coupons");
const newCode = () => `CODE${++count}`;
const day = (offset) => new Date(Date.now() + offset * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
const newCoupon = async (change) => (await Coupon().create({ ...TERMS, code: newCode(), ...change })).code;
const uses = async (code) => (await Coupon().findOne({ code })).usedCount;
const newProduct = (change) =>
  mongoose.model("products").create({
    title: "Kurta", description: "Cotton", brand: "Acme", color: "Green", imageUrl: "https://example.com/a.jpg",
    price: 1000, discountedPrice: 600, discountPercent: 40, quantity: 50, category: new mongoose.Types.ObjectId(),
    sizes: [{ name: "M", quantity: 50 }], ...change,
  });
const newCustomer = async () => {
  const email = `k${++count}@example.com`;
  const body = { firstName: "Asha", lastName: "Rao", email, password: "password123" };
  const token = (await api("POST", "/auth/signup", { body })).body.data.jwt;
  const call = (method, path, data) => api(method, path, { token, body: data });
  const addressId = (await call("POST", "/api/addresses", ADDRESS)).body.data._id;
  const order = (expectedTotal) => call("POST", "/api/orders", { addressId, paymentMethod: "COD", expectedTotal });
  return {
    email, call, order,
    fill: async (quantity = 1) => {
      const product = await newProduct();
      await call("PUT", "/api/cart/add", { productId: product._id, size: "M", quantity });
      return product;
    },
    bag: async () => (await call("GET", "/api/cart")).body.data,
    use: (code) => call("PUT", "/api/cart/coupon", { code }),
    offers: async () => (await call("GET", "/api/cart/offers")).body.data,
  };
};
const money = ({ totalPrice, discount, coupon, totalDiscountedPrice }) =>
  [totalPrice, discount, coupon?.discount ?? null, totalDiscountedPrice];
const placed = async (customer, total) => {
  const { status, body } = await customer.order(total);
  assert.equal(status, 201, JSON.stringify(body));
  return body.data;
};

describe("a coupon in the bag", () => {
  it("lowers the total after the product discount, and can be taken off", async () => {
    const customer = await newCustomer();
    const code = await newCoupon();
    await customer.fill(2);
    const { status, body } = await customer.use(` ${code.toLowerCase()} `);
    assert.equal(status, 200, JSON.stringify(body));
    assert.deepEqual(money(body.data), [2000, 800, 120, 1080]);
    assert.deepEqual([body.data.coupon.code, body.data.coupon.issue], [code, null]);
    assert.deepEqual(body.data.coupon.offer, {
      code, kind: "PERCENT", value: 10, maxDiscount: null, minTotal: 0, endsOn: null, isFirstOrderOnly: false,
    });
    const { data } = (await customer.call("DELETE", "/api/cart/coupon")).body;
    assert.deepEqual(money(data), [2000, 800, null, 1200]);
  });

  it("keeps to the highest discount and to whole rupees", async () => {
    const customer = await newCustomer();
    await customer.fill();
    const limited = await customer.use(await newCoupon({ value: 50, maxDiscount: 99 }));
    assert.equal(limited.body.data.coupon.discount, 99);
    const uneven = await customer.use(await newCoupon({ value: 7 }));
    assert.equal(uneven.body.data.coupon.discount, 42);
    await customer.fill();
    await mongoose.model("products").updateMany({}, { discountedPrice: 599 });
    assert.equal((await customer.bag()).coupon.discount, 83, "7% of 1198 is 83.86");
  });

  it("stays when the bag gets too small, saves nothing then, and works again later", async () => {
    const customer = await newCustomer();
    await customer.fill(2);
    await customer.use(await newCoupon({ kind: "AMOUNT", value: 200, minTotal: 1200 }));
    const { items } = await customer.bag();
    const set = async (quantity) => (await customer.call("PATCH", `/api/cart_items/${items[0]._id}`, { quantity })).body.data;
    const small = await set(1);
    assert.deepEqual([small.coupon.issue, ...money(small)], ["MIN_TOTAL", 1000, 400, 0, 600]);
    assert.equal(small.canCheckout, true, "the bag can be bought without it");
    assert.deepEqual(money(await set(2)), [2000, 800, 200, 1000]);
  });

  it("does not count what cannot be bought", async () => {
    const customer = await newCustomer();
    const gone = await customer.fill();
    await customer.fill();
    await customer.use(await newCoupon({ value: 50 }));
    await mongoose.model("products").updateOne({ _id: gone._id }, { deletedAt: new Date() });
    assert.equal((await customer.bag()).coupon.discount, 300);
  });

  it("says why a code is refused, and leaves the bag as it is", async () => {
    const customer = await newCustomer();
    assert.match((await customer.use(await newCoupon())).body.message, /something in your bag/);
    await customer.fill();
    const refused = async (change, status, message) => {
      const answer = await customer.use(await newCoupon(change));
      assert.equal(answer.status, status, JSON.stringify(change));
      assert.match(answer.body.message, message);
    };
    await refused({ isActive: false }, 404, /do not know/);
    await refused({ startsOn: day(2) }, 404, /do not know/);
    await refused({ endsOn: day(-2) }, 409, /expired/);
    await refused({ maxUses: 3, usedCount: 3 }, 409, /used up/);
    await refused({ minTotal: 2000 }, 409, /₹1,400 more/);
    assert.equal((await customer.use("NOPE99")).status, 404);
    assert.equal((await customer.use("")).status, 400);
    assert.equal((await customer.use({ $ne: null })).status, 400);
    assert.equal((await customer.bag()).coupon, null);
  });

  it("stops working when the shop pauses or deletes it", async () => {
    const customer = await newCustomer();
    await customer.fill();
    const code = await newCoupon();
    await customer.use(code);
    await Coupon().updateOne({ code }, { isActive: false });
    const { coupon, totalDiscountedPrice } = await customer.bag();
    assert.deepEqual([coupon, totalDiscountedPrice], [{ code, discount: 0, issue: "UNKNOWN", offer: null }, 600]);
    await Coupon().deleteOne({ code });
    assert.equal((await customer.bag()).coupon.issue, "UNKNOWN");
  });

  it("slows down someone who tries many codes", async () => {
    const customer = await newCustomer();
    await customer.fill();
    for (let i = 0; i < 30; i++) assert.equal((await customer.use(`GUESS${i}`)).status, 404);
    assert.equal((await customer.use("GUESS30")).status, 429);
    const other = await newCustomer();
    await other.fill();
    assert.equal((await other.use(await newCoupon())).status, 200, "others are not affected");
  });
});

describe("ordering with a coupon", () => {
  it("keeps what was agreed, counts the use and empties the bag", async () => {
    const customer = await newCustomer();
    const code = await newCoupon();
    await customer.fill(2);
    await customer.use(code);
    const preview = (await customer.call("POST", "/api/checkout/preview", {})).body.data;
    assert.deepEqual(money(preview), [2000, 800, 120, 1080]);

    assert.equal((await customer.order(1200)).status, 409, "the customer has to see the right total");
    const order = await placed(customer, 1080);
    assert.deepEqual(order.coupon, { code, discount: 120 });
    assert.deepEqual(money(order), [2000, 800, 120, 1080]);
    assert.equal(await uses(code), 1);
    const bag = await customer.bag();
    assert.deepEqual([bag.items, bag.coupon], [[], null]);

    await Coupon().updateOne({ code }, { value: 50 });
    const { data } = (await customer.call("GET", `/api/orders/${order._id}`)).body;
    assert.equal(data.coupon.discount, 120, "a later change does not touch the order");
    const shown = (await shop.call("GET", `/api/admin/orders/${order._id}`)).body.data;
    assert.deepEqual(shown.coupon, { code, discount: 120 });
  });

  it("does not count a coupon that saved nothing", async () => {
    const customer = await newCustomer();
    const code = await newCoupon({ minTotal: 1000 });
    await customer.fill(2);
    await customer.use(code);
    const { items } = await customer.bag();
    await customer.call("PATCH", `/api/cart_items/${items[0]._id}`, { quantity: 1 });
    const order = await placed(customer, 600);
    assert.equal(order.coupon, null);
    assert.equal(await uses(code), 0);
  });

  it("keeps to the number of uses for one customer, and gives one back when the order is cancelled", async () => {
    const customer = await newCustomer();
    const code = await newCoupon({ maxUsesPerCustomer: 1 });
    await customer.fill();
    await customer.use(code);
    const order = await placed(customer, 540);
    await customer.fill();
    assert.match((await customer.use(code)).body.message, /already used/);

    await customer.call("PUT", `/api/orders/${order._id}/cancel`, {});
    assert.equal(await uses(code), 0);
    assert.equal((await customer.use(code)).status, 200);
    const again = await placed(customer, 540);
    await shop.call("PUT", `/api/admin/orders/${again._id}/cancel`, { reason: "Out of stock" });
    assert.equal(await uses(code), 0, "also when the shop cancels");
  });

  it("is refused for a second order when it is for the first one", async () => {
    const customer = await newCustomer();
    const code = await newCoupon({ isFirstOrderOnly: true });
    await customer.fill();
    await customer.use(code);
    await placed(customer, 540);
    await customer.fill();
    assert.match((await customer.use(code)).body.message, /first order/);
  });

  it("gives the last use to one customer when several order at once", async () => {
    const code = await newCoupon({ maxUses: 1 });
    const customers = await Promise.all([1, 2, 3, 4].map(() => newCustomer()));
    for (const customer of customers) {
      await customer.fill();
      await customer.use(code);
    }
    const answers = await Promise.all(customers.map((customer) => customer.order(540)));
    assert.deepEqual(answers.map(({ status }) => status).sort(), [201, 409, 409, 409]);
    assert.equal(await uses(code), 1);
    const loser = customers[answers.findIndex(({ status }) => status === 409)];
    const bag = await loser.bag();
    assert.deepEqual([bag.coupon.issue, bag.totalDiscountedPrice], ["USED_UP", 600]);
    assert.equal((await loser.order(600)).status, 201, "and can order without it");
  });

  it("is used once when one customer orders twice at once", async () => {
    const customer = await newCustomer();
    const code = await newCoupon({ maxUsesPerCustomer: 1 });
    await customer.fill();
    await customer.use(code);
    const answers = await Promise.all([1, 2, 3].map(() => customer.order(540)));
    assert.deepEqual(answers.map(({ status }) => status).sort(), [201, 409, 409]);
    assert.equal(await uses(code), 1);
  });
});

describe("offers", () => {
  it("shows everyone what is running now, and nothing secret", async () => {
    await Coupon().deleteMany({});
    const shown = [await newCoupon({ endsOn: day(1) }), await newCoupon({ maxUses: 2, usedCount: 1 })];
    for (const change of [
      { isPublic: false }, { isActive: false }, { startsOn: day(2) }, { endsOn: day(-2) }, { maxUses: 1, usedCount: 1 },
    ]) await newCoupon(change);
    const { status, body } = await api("GET", "/api/coupons");
    assert.equal(status, 200);
    assert.deepEqual(body.data.map(({ code }) => code), shown.toReversed());
    assert.deepEqual(Object.keys(body.data[0]).sort(), [
      "code", "endsOn", "isFirstOrderOnly", "kind", "maxDiscount", "minTotal", "value",
    ]);
  });

  it("finds an offer for a returning customer behind many for first orders", async () => {
    await Coupon().deleteMany({});
    const old = await newCoupon();
    for (let i = 0; i < 20; i++) await newCoupon({ isFirstOrderOnly: true });
    const customer = await newCustomer();
    await customer.fill();
    assert.equal((await customer.offers()).length, 20);
    await placed(customer, 600);
    await customer.fill();
    assert.deepEqual((await customer.offers()).map(({ code }) => code), [old]);
  });

  it("puts the biggest saving for this bag first, and leaves out what this customer cannot use", async () => {
    await Coupon().deleteMany({});
    const first = await newCoupon({ isFirstOrderOnly: true, value: 20 });
    const far = await newCoupon({ minTotal: 5000, value: 30 });
    const near = await newCoupon({ minTotal: 700, value: 30 });
    const small = await newCoupon({ value: 5 });
    const customer = await newCustomer();
    await customer.fill();
    const list = async () => (await customer.offers()).map(({ code, discount, missing }) => [code, discount, missing]);
    assert.deepEqual(await list(), [[first, 120, 0], [small, 30, 0], [near, 0, 100], [far, 0, 4400]]);
    await customer.use(small);
    assert.equal((await list())[0][1], 120, "counted without the coupon that is in the bag");
    await placed(customer, 570);
    await customer.fill();
    assert.deepEqual((await list()).map(([code]) => code), [small, near, far]);
  });
});

describe("the shop's coupons", () => {
  const create = (change) => shop.call("POST", "/api/admin/coupons", { ...TERMS, code: newCode(), ...change });

  it("creates, lists, changes and deletes", async () => {
    const { status, body } = await create({ code: " diwali25 ", value: 25, endsOn: day(30) });
    assert.equal(status, 201, JSON.stringify(body));
    const coupon = body.data;
    assert.deepEqual([coupon.code, coupon.usedCount, coupon.state], ["DIWALI25", 0, "RUNNING"]);
    const { content } = (await shop.call("GET", "/api/admin/coupons")).body.data;
    assert.equal(content[0].code, "DIWALI25");

    const path = `/api/admin/coupons/${coupon._id}`;
    const changed = await shop.call("PUT", path, { ...TERMS, isActive: false, revision: coupon.revision });
    assert.deepEqual([changed.body.data.value, changed.body.data.endsOn, changed.body.data.state], [10, null, "PAUSED"]);
    assert.equal((await shop.call("GET", path)).body.data.state, "PAUSED");
    assert.equal((await shop.call("PUT", path, { ...TERMS, revision: 1, code: "OTHER1" })).status, 400, "the code stays");
    assert.equal((await shop.call("DELETE", path)).status, 200);
    assert.equal((await shop.call("GET", path)).status, 404);
  });

  it("does not let an old page undo a pause", async () => {
    const { _id, revision } = (await create()).body.data;
    const change = (terms) => shop.call("PUT", `/api/admin/coupons/${_id}`, { ...TERMS, revision, ...terms });
    assert.equal((await change({ isActive: false })).status, 200);
    assert.equal((await change({ endsOn: day(9) })).status, 409);
    const { data } = (await shop.call("GET", `/api/admin/coupons/${_id}`)).body;
    assert.deepEqual([data.state, data.endsOn], ["PAUSED", null]);
    assert.equal((await change({ endsOn: day(9), revision: data.revision })).status, 200);
  });

  it("tells the state of each one", async () => {
    const state = async (change) => (await create(change)).body.data.state;
    assert.equal(await state({ startsOn: day(3) }), "PLANNED");
    assert.equal(await state({ endsOn: day(-2) }), "ENDED");
    const code = await newCoupon({ maxUses: 1, usedCount: 1 });
    const { _id } = await Coupon().findOne({ code });
    assert.equal((await shop.call("GET", `/api/admin/coupons/${_id}`)).body.data.state, "USED_UP");
  });

  it("refuses terms that make no sense", async () => {
    const field = async (change) => {
      const { status, body } = await create(change);
      assert.equal(status, 400, JSON.stringify(change));
      return body.errors[0].field;
    };
    assert.equal(await field({ value: 91 }), "value");
    assert.equal(await field({ value: 2.5 }), "value");
    assert.equal(await field({ kind: "AMOUNT", value: 500, minTotal: 500 }), "minTotal");
    assert.equal(await field({ kind: "AMOUNT", value: 500, minTotal: 900, maxDiscount: 100 }), "maxDiscount");
    assert.equal(await field({ startsOn: "2027-02-10", endsOn: "2027-02-09" }), "endsOn");
    assert.equal(await field({ startsOn: "2027-02-31" }), "startsOn");
    assert.equal(await field({ code: "A B" }), "code");
    assert.equal(await field({ maxUses: undefined }), "maxUses", "nothing is assumed");
  });

  it("refuses a code that exists, and never deletes one that was used", async () => {
    const code = await newCoupon({ usedCount: 1 });
    const again = await create({ code: code.toLowerCase() });
    assert.deepEqual([again.status, again.body.errors[0].field], [409, "code"]);
    const { _id } = await Coupon().findOne({ code });
    assert.equal((await shop.call("DELETE", `/api/admin/coupons/${_id}`)).status, 409);
    assert.equal((await shop.call("DELETE", `/api/admin/coupons/${MISSING_ID}`)).status, 404);
    assert.equal((await shop.call("PUT", `/api/admin/coupons/${MISSING_ID}`, { ...TERMS, revision: 0 })).status, 404);
  });

  it("is closed to customers and visitors", async () => {
    const customer = await newCustomer();
    const requests = [["GET", ""], ["POST", ""], ["GET", `/${MISSING_ID}`], ["PUT", `/${MISSING_ID}`], ["DELETE", `/${MISSING_ID}`]];
    for (const [method, path] of requests) {
      assert.equal((await api(method, `/api/admin/coupons${path}`)).status, 401, `${method} ${path}`);
      assert.equal((await customer.call(method, `/api/admin/coupons${path}`)).status, 403, `${method} ${path}`);
    }
    for (const [method, path] of [["GET", "offers"], ["PUT", "coupon"], ["DELETE", "coupon"]]) {
      assert.equal((await api(method, `/api/cart/${path}`)).status, 401, path);
    }
  });
});
