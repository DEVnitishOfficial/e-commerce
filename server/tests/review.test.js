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
const newProduct = () =>
  model("products").create({
    title: "Kurta", description: "Cotton", brand: "Acme", color: "Green", imageUrl: "https://example.com/a.jpg",
    price: 1000, discountedPrice: 600, discountPercent: 40, quantity: 5, category: new mongoose.Types.ObjectId(),
    sizes: [{ name: "M", quantity: 5 }],
  });

let orderCount = 0;
// The order flow has its own tests, so orders are saved directly here.
const saveOrder = (user, product, status) =>
  model("orders").create({
    user, orderNumber: `TA-${++orderCount}`, status, paymentMethod: "COD", totalItems: 1, totalPrice: 1000, totalDiscountedPrice: 600, discount: 400,
    items: [{
      product: product._id, title: "Kurta", brand: "Acme", color: "Green", imageUrl: "https://example.com/a.jpg",
      size: "M", quantity: 1, unitPrice: 1000, unitDiscountedPrice: 600,
    }],
    shippingAddress: {
      firstName: "A", lastName: "B", streetAddress: "12 MG Road", city: "Pune", state: "MH", zipCode: "411001",
      mobile: "9876543210",
    },
  });

const newCustomer = async (firstName = "Asha") => {
  const email = `r${++count}@example.com`;
  const body = { firstName, lastName: "Rao", email, password: "password123" };
  const { jwt: token, user } = (await api("POST", "/auth/signup", { body })).body.data;
  const post = (path, data) => api("POST", path, { token, body: data });
  return {
    id: user._id,
    email,
    rate: (product, rating) => post("/api/ratings/create", { productId: product._id, rating }),
    review: (product, review) => post("/api/reviews/create", { productId: product._id, review }),
    remove: (id) => api("DELETE", `/api/reviews/${id}`, { token }),
  };
};
const newBuyer = async (product, name) => {
  const customer = await newCustomer(name);
  await saveOrder(customer.id, product, "DELIVERED");
  return customer;
};
const get = async (path) => {
  const response = await api("GET", path);
  assert.equal(response.status, 200, JSON.stringify(response.body));
  return response.body.data;
};
const summary = ({ _id }) => get(`/api/ratings/product/${_id}`);
const reviews = ({ _id }, query = "") => get(`/api/reviews/product/${_id}?${query}`);

describe("who may rate and review", () => {
  it("allows only customers who received the product", async () => {
    const [product, other] = [await newProduct(), await newProduct()];
    const customer = await newCustomer();
    assert.equal((await customer.rate(product, 5)).status, 403, "never ordered");
    for (const status of ["PLACED", "SHIPPED", "CANCELLED"]) await saveOrder(customer.id, product, status);
    assert.equal((await customer.rate(product, 5)).status, 403, "not delivered");
    assert.equal((await customer.review(product, "Great")).status, 403);

    await saveOrder(customer.id, product, "DELIVERED");
    assert.equal((await customer.rate(product, 5)).status, 201);
    assert.equal((await customer.review(product, "Great")).status, 201);
    assert.equal((await customer.rate(other, 5)).status, 403, "a different product");
  });

  it("needs a login to write but not to read", async () => {
    const product = await newProduct();
    for (const path of ["/api/ratings/create", "/api/reviews/create"]) assert.equal((await api("POST", path)).status, 401);
    assert.equal((await api("DELETE", `/api/reviews/${MISSING_ID}`)).status, 401);
    assert.equal((await summary(product)).ratingCount, 0);
    assert.deepEqual((await reviews(product)).content, []);
  });

  it("answers 404 for missing and deleted products", async () => {
    const product = await newProduct();
    const buyer = await newBuyer(product);
    await product.updateOne({ deletedAt: new Date() });
    assert.equal((await buyer.rate(product, 5)).status, 404);
    for (const id of [product._id, MISSING_ID]) {
      assert.equal((await api("GET", `/api/ratings/product/${id}`)).status, 404);
      assert.equal((await api("GET", `/api/reviews/product/${id}`)).status, 404);
    }
    assert.equal((await api("GET", "/api/ratings/product/bad")).status, 400);
  });

  it("rejects invalid input", async () => {
    const product = await newProduct();
    const buyer = await newBuyer(product);
    for (const rating of [0, 6, 4.5, "5", null, undefined]) {
      assert.equal((await buyer.rate(product, rating)).status, 400, String(rating));
    }
    for (const review of ["", "  a  ", "x".repeat(2001), { $ne: null }, undefined]) {
      assert.equal((await buyer.review(product, review)).status, 400);
    }
    assert.equal((await buyer.rate({ _id: "bad" }, 5)).status, 400);
  });
});

describe("ratings", () => {
  it("counts each customer once and uses the latest rating", async () => {
    const product = await newProduct();
    const [first, second, third] = [await newBuyer(product), await newBuyer(product), await newBuyer(product)];
    await first.rate(product, 1);
    await second.rate(product, 4);
    await third.rate(product, 4);
    assert.deepEqual(await summary(product), {
      averageRating: 3, ratingCount: 3, breakdown: { 1: 1, 2: 0, 3: 0, 4: 2, 5: 0 },
    });

    assert.equal((await first.rate(product, 5)).status, 200, "updated, not added");
    assert.deepEqual(await summary(product), {
      averageRating: 4.3, ratingCount: 3, breakdown: { 1: 0, 2: 0, 3: 0, 4: 2, 5: 1 },
    });
    const shown = await get(`/api/products/id/${product._id}`);
    assert.deepEqual([shown.averageRating, shown.ratingCount], [4.3, 3], "the product shows the same");
    const [listed] = (await get("/api/products?sort=newest&pageSize=1")).content;
    assert.deepEqual([listed._id, listed.averageRating], [String(product._id), 4.3]);
  });

  it("stays correct when many ratings arrive at once", async () => {
    const product = await newProduct();
    const buyers = await Promise.all([1, 2, 3, 4, 5].map(() => newBuyer(product)));
    const results = await Promise.all([
      ...buyers.map((buyer, index) => buyer.rate(product, index + 1)),
      buyers[4].rate(product, 5),
      buyers[4].rate(product, 5),
    ]);
    assert.ok(results.every(({ status }) => status < 300), results.map(({ status }) => status).join());
    const { averageRating, ratingCount } = await summary(product);
    assert.deepEqual([averageRating, ratingCount], [3, 5]);
    const { ratingTotal, ratingCount: stored } = await model("products").findById(product._id);
    assert.deepEqual([ratingTotal, stored], [15, 5]);
  });
});

describe("reviews", () => {
  it("shows the text, rating and a shortened name, but no private details", async () => {
    const product = await newProduct();
    const buyer = await newBuyer(product);
    await buyer.rate(product, 4);
    await buyer.review(product, "  Soft <b>cotton</b>  ");
    const [review] = (await reviews(product)).content;
    assert.deepEqual(Object.keys(review).sort(), ["_id", "name", "rating", "review", "reviewedAt"]);
    assert.deepEqual([review.name, review.rating, review.review], ["Asha R.", 4, "Soft <b>cotton</b>"]);
  });

  it("keeps one review per customer, newest first, in pages", async () => {
    const product = await newProduct();
    const [first, second] = [await newBuyer(product, "Meera"), await newBuyer(product, "Ravi")];
    await first.review(product, "First version");
    await second.review(product, "Second");
    assert.deepEqual((await reviews(product)).content.map(({ name }) => name), ["Ravi R.", "Meera R."]);
    assert.equal((await first.review(product, "Better version")).status, 200);
    const page = await reviews(product, "pageSize=1");
    assert.deepEqual([page.content[0].review, page.totalItems, page.totalPages], ["Better version", 2, 2]);

    const both = await Promise.all([second.review(product, "Click one"), second.review(product, "Click two")]);
    assert.deepEqual(both.map(({ status }) => status), [200, 200]);
    assert.equal((await reviews(product)).totalItems, 2);
  });

  it("does not list customers who only gave a rating", async () => {
    const product = await newProduct();
    await (await newBuyer(product)).rate(product, 5);
    assert.equal((await reviews(product)).totalItems, 0);
  });

  it("can be deleted by its writer or an admin, and the rating stays", async () => {
    const product = await newProduct();
    const [writer, other, admin] = [await newBuyer(product), await newCustomer(), await newCustomer()];
    await model("users").updateOne({ email: admin.email }, { role: "ADMIN" });
    await writer.rate(product, 2);
    const first = (await writer.review(product, "Not good")).body.data;

    assert.equal((await other.remove(first._id)).status, 404);
    assert.equal((await writer.remove(first._id)).status, 200);
    assert.equal((await writer.remove(first._id)).status, 404);
    assert.deepEqual((await reviews(product)).content, []);
    assert.equal((await summary(product)).averageRating, 2);

    const second = await writer.review(product, "Rude words");
    assert.equal(second.status, 201);
    assert.equal((await admin.remove(second.body.data._id)).status, 200);
  });
});
