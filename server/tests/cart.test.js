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

const Product = () => mongoose.model("products");
const newProduct = (change) =>
  Product().create({
    title: "Kurta", description: "Cotton", brand: "Acme", color: "Green", imageUrl: "https://example.com/a.jpg",
    price: 1000, discountedPrice: 600, discountPercent: 40, quantity: 28, category: new mongoose.Types.ObjectId(),
    sizes: [{ name: "M", quantity: 20 }, { name: "L", quantity: 3 }, { name: "XL", quantity: 0 }],
    ...change,
  });
const newCustomer = async () => {
  const body = { firstName: "A", lastName: "B", email: `c${++count}@example.com`, password: "password123" };
  const token = (await api("POST", "/auth/signup", { body })).body.data.jwt;
  return {
    token,
    get: async () => (await api("GET", "/api/cart", { token })).body.data,
    add: (product, size, quantity) =>
      api("PUT", "/api/cart/add", { token, body: { productId: product._id ?? product, size, quantity } }),
    set: (id, quantity) => api("PATCH", `/api/cart_items/${id}`, { token, body: { quantity } }),
    remove: (id) => api("DELETE", `/api/cart_items/${id}`, { token }),
    clear: () => api("DELETE", "/api/cart", { token }),
  };
};
const totals = ({ totalItems, totalPrice, totalDiscountedPrice, discount }) =>
  [totalItems, totalPrice, totalDiscountedPrice, discount];

describe("cart", () => {
  it("starts empty and cannot be checked out", async () => {
    const cart = await (await newCustomer()).get();
    assert.deepEqual(cart, {
      items: [], totalItems: 0, totalPrice: 0, totalDiscountedPrice: 0, discount: 0, coupon: null, canCheckout: false,
    });
  });

  it("adds items, keeps sizes apart and joins equal ones", async () => {
    const customer = await newCustomer();
    const product = await newProduct();
    assert.equal((await customer.add(product, "M")).status, 200);
    await customer.add(product, "l", 2);
    const cart = (await customer.add(product, " m ", 3)).body.data;

    assert.deepEqual(cart.items.map(({ size, quantity }) => [size, quantity]), [["M", 4], ["L", 2]]);
    assert.deepEqual(cart.items.map(({ price, discountedPrice }) => [price, discountedPrice]), [[4000, 2400], [2000, 1200]]);
    assert.deepEqual(cart.items.map(({ maxQuantity }) => maxQuantity), [10, 3]);
    assert.deepEqual(totals(cart), [6, 6000, 3600, 2400]);
    assert.equal(cart.canCheckout, true);
    assert.deepEqual(await customer.get(), cart);
  });

  it("tells when the price changed, until the customer changes the item", async () => {
    const customer = await newCustomer();
    const product = await newProduct();
    const previous = ({ items }) => items[0].previousPrice;
    const added = (await customer.add(product, "M")).body.data;
    assert.equal(previous(added), null);

    await Product().updateOne({ _id: product._id }, { discountedPrice: 700 });
    const cart = await customer.get();
    assert.equal(previous(cart), 600);
    assert.equal(cart.totalDiscountedPrice, 700, "the current price counts");
    assert.equal(previous((await customer.set(cart.items[0]._id, 2)).body.data), null);

    // Items from before this was stored.
    await mongoose.model("cart").updateOne({ "items._id": cart.items[0]._id }, { $unset: { "items.$.seenPrice": 1 } });
    assert.equal(previous(await customer.get()), null);
  });

  it("changes, removes and empties", async () => {
    const customer = await newCustomer();
    const product = await newProduct();
    await customer.add(product, "M");
    const { items } = (await customer.add(product, "L")).body.data;

    assert.deepEqual(totals((await customer.set(items[0]._id, 5)).body.data), [6, 6000, 3600, 2400]);
    const afterRemove = await customer.remove(items[0]._id);
    assert.deepEqual(afterRemove.body.data.items.map(({ size }) => size), ["L"]);
    assert.equal((await customer.remove(items[0]._id)).status, 404);
    assert.deepEqual((await customer.clear()).body.data.items, []);
    assert.equal((await customer.clear()).status, 200, "emptying an empty cart is fine");
  });

  it("rejects invalid quantities, sizes and products", async () => {
    const customer = await newCustomer();
    const product = await newProduct();
    for (const quantity of [0, -5, 1.5, "2", null, { $gt: 0 }]) {
      assert.equal((await customer.add(product, "M", quantity)).status, 400, String(quantity));
    }
    for (const size of [undefined, "", { $ne: null }]) assert.equal((await customer.add(product, size)).status, 400);
    assert.equal((await customer.add("bad-id", "M")).status, 400);
    assert.equal((await customer.add(MISSING_ID, "M")).status, 409);
    assert.equal((await customer.add(product, "XXL")).status, 409);

    const [item] = (await customer.add(product, "M")).body.data.items;
    for (const quantity of [0, -5, undefined]) assert.equal((await customer.set(item._id, quantity)).status, 400);
    assert.equal((await customer.set("bad-id", 1)).status, 404);
    assert.equal((await customer.get()).items[0].quantity, 1);
  });

  it("respects stock and the limit of 10", async () => {
    const customer = await newCustomer();
    const product = await newProduct();
    assert.match((await customer.add(product, "XL")).body.message, /out of stock/);
    assert.match((await customer.add(product, "L", 4)).body.message, /Only 3 left/);
    await customer.add(product, "L", 2);
    assert.match((await customer.add(product, "L", 2)).body.message, /Only 3 left in stock, and you already have 2 in your bag/);
    const { items } = (await customer.add(product, "M", 10)).body.data;
    assert.match((await customer.add(product, "M")).body.message, /up to 10/);
    assert.equal((await customer.set(items[1]._id, 11)).status, 409);
    assert.deepEqual((await customer.get()).items.map(({ quantity }) => quantity), [2, 10]);
  });

  it("counts every click when several arrive at once", async () => {
    const customer = await newCustomer();
    const product = await newProduct();
    const results = await Promise.all([1, 2, 3, 4, 5].map(() => customer.add(product, "M")));
    assert.deepEqual(results.map(({ status }) => status), [200, 200, 200, 200, 200]);
    assert.deepEqual((await customer.get()).items.map(({ quantity }) => quantity), [5]);
  });
});

describe("cart when products change", () => {
  it("shows the new price at once", async () => {
    const customer = await newCustomer();
    const product = await newProduct();
    await customer.add(product, "M", 2);
    await product.updateOne({ price: 2000, discountedPrice: 1500 });
    assert.deepEqual(totals(await customer.get()), [2, 4000, 3000, 1000]);
  });

  it("marks items that cannot be bought and leaves them out of the total", async () => {
    const customer = await newCustomer();
    const [fine, deleted, sizeGone, soldOut, low] = await Promise.all([1, 2, 3, 4, 5].map(() => newProduct()));
    for (const product of [fine, deleted, sizeGone, soldOut, low]) await customer.add(product, "M", 2);
    await deleted.updateOne({ deletedAt: new Date() });
    await sizeGone.updateOne({ sizes: [{ name: "S", quantity: 5 }] });
    await soldOut.updateOne({ sizes: [{ name: "M", quantity: 0 }] });
    await low.updateOne({ sizes: [{ name: "M", quantity: 1 }] });

    const cart = await customer.get();
    assert.deepEqual(
      cart.items.map(({ issue }) => issue),
      [null, "UNAVAILABLE", "UNAVAILABLE", "OUT_OF_STOCK", "NOT_ENOUGH_STOCK"]
    );
    assert.deepEqual(totals(cart), [2, 2000, 1200, 800]);
    assert.equal(cart.canCheckout, false);

    assert.equal((await customer.set(cart.items[1]._id, 1)).status, 409);
    for (const { _id } of cart.items.slice(1, 4)) assert.equal((await customer.remove(_id)).status, 200);
    assert.equal((await customer.set(cart.items[4]._id, 1)).body.data.canCheckout, true);
  });
});

describe("the bag of a visitor", () => {
  const preview = (items) => api("POST", "/api/cart/preview", { body: { items } });
  const join = async () => {
    const customer = await newCustomer();
    return { ...customer, join: (items) => api("POST", "/api/cart/join", { token: customer.token, body: { items } }) };
  };
  const newKey = () => (++count).toString(16).padStart(32, "0");
  const line = ({ size, quantity, previousPrice }) => [size, quantity, previousPrice];

  it("is priced without a login, and nothing is saved", async () => {
    const before = await mongoose.model("cart").countDocuments();
    const [product, soldOut] = [await newProduct(), await newProduct()];
    const { status, body } = await preview([
      { productId: product._id, size: "m", quantity: 2, seenPrice: 500 },
      { productId: soldOut._id, size: "XL", quantity: 1 },
      { productId: MISSING_ID, size: "M", quantity: 1 },
    ]);
    assert.equal(status, 200);
    assert.deepEqual(totals(body.data), [2, 2000, 1200, 800]);
    assert.deepEqual(body.data.items.map(({ issue }) => issue), [null, "OUT_OF_STOCK", "UNAVAILABLE"]);
    assert.equal(body.data.items[0].previousPrice, 500);
    assert.equal(body.data.canCheckout, false);
    assert.deepEqual((await preview([])).body.data.items, []);
    assert.equal(await mongoose.model("cart").countDocuments(), before);
  });

  it("refuses lists that are damaged or too long", async () => {
    const item = { productId: MISSING_ID, size: "M", quantity: 1, key: newKey() };
    const customer = await join();
    for (const items of [undefined, "x", [{}], [{ ...item, quantity: 0 }], [{ ...item, productId: { $ne: 1 } }], Array(51).fill(item)]) {
      assert.equal((await preview(items)).status, 400, JSON.stringify(items)?.slice(0, 60));
      assert.equal((await customer.join(items)).status, 400);
    }
    for (const key of [undefined, "x", 7]) assert.equal((await customer.join([{ ...item, key }])).status, 400);
    assert.equal((await api("POST", "/api/cart/join", { body: { items: [item] } })).status, 401);
  });

  it("joins the customer's own bag, and doing it again changes nothing", async () => {
    const customer = await join();
    const [product, other] = [await newProduct(), await newProduct()];
    await customer.add(product, "M", 3);
    await customer.add(product, "L", 1);
    const items = [
      { productId: product._id, size: "M", quantity: 2, seenPrice: 1 },
      { productId: product._id, size: "L", quantity: 2 },
      { productId: other._id, size: "M", quantity: 400, seenPrice: 650 },
      { productId: MISSING_ID, size: "M", quantity: 1 },
    ].map((item) => ({ ...item, key: newKey() }));
    const first = (await customer.join(items)).body.data;
    assert.deepEqual(first.items.map(line), [["M", 3, null], ["L", 2, null], ["M", 10, 650]]);
    assert.deepEqual((await customer.join(items)).body.data, first);
    assert.deepEqual(await customer.get(), first);
  });

  it("does not bring back what was removed after it had joined", async () => {
    const customer = await join();
    const item = { productId: (await newProduct())._id, size: "M", quantity: 2, key: newKey() };
    await customer.join([item]);
    await customer.clear();
    const later = { ...item, size: "L", key: newKey() };
    assert.deepEqual((await customer.join([item, later])).body.data.items.map(line), [["L", 2, null]]);
    const chosenAgain = await customer.join([{ ...item, key: newKey() }]);
    assert.deepEqual(chosenAgain.body.data.items.map(line), [["L", 2, null], ["M", 2, null]]);
  });

  it("keeps what is sold out, and never more than the bag can hold", async () => {
    const customer = await join();
    const product = await newProduct();
    const sizes = Array.from({ length: 50 }, (_, index) => ({ name: `S${index}`, quantity: 1 }));
    const wide = await newProduct({ sizes });
    const { items } = (await customer.join([{ productId: product._id, size: "XL", quantity: 1, key: newKey() }])).body.data;
    assert.equal(items[0].issue, "OUT_OF_STOCK");
    const full = await customer.join(sizes.map(({ name }) => ({ productId: wide._id, size: name, quantity: 1, key: newKey() })));
    assert.equal(full.body.data.items.length, 50);
  });

  it("joins once when two tabs do it at the same time", async () => {
    const customer = await join();
    const items = [{ productId: (await newProduct())._id, size: "M", quantity: 2, key: newKey() }];
    const answers = await Promise.all([customer.join(items), customer.join(items)]);
    assert.deepEqual(answers.map(({ status }) => status), [200, 200]);
    assert.deepEqual((await customer.get()).items.map(line), [["M", 2, null]]);
  });
});

describe("cart ownership", () => {
  it("needs a login", async () => {
    const calls = [["GET", "/api/cart"], ["PUT", "/api/cart/add"], ["DELETE", "/api/cart"],
      ["PATCH", `/api/cart_items/${MISSING_ID}`], ["DELETE", `/api/cart_items/${MISSING_ID}`]];
    for (const [method, path] of calls) assert.equal((await api(method, path)).status, 401, `${method} ${path}`);
  });

  it("hides another customer's items", async () => {
    const [owner, other] = [await newCustomer(), await newCustomer()];
    const [item] = (await owner.add(await newProduct(), "M", 2)).body.data.items;
    assert.equal((await other.set(item._id, 1)).status, 404);
    assert.equal((await other.remove(item._id)).status, 404);
    assert.equal((await other.clear()).status, 200);
    assert.equal((await owner.get()).items[0].quantity, 2);
  });
});
