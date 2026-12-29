import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import { startApi } from "./helpers.js";

const MISSING_ID = "507f1f77bcf86cd799439011";
const PASSWORD = "password123";
const PRODUCT = {
  title: "Kurta", description: "Pure cotton", brand: "Test", color: "Green", imageUrl: "https://example.com/a.jpg",
  price: 1000, discountedPrice: 500, sizes: [{ name: "M", quantity: 10 }], category: ["Men", "Clothing", "Kurtas"],
};

let api;
let stop;
let customer;
let admin;
let product;

const signup = async (name) => {
  const body = { firstName: name, lastName: "Test", email: `${name}@example.com`, password: PASSWORD };
  return (await api("POST", "/auth/signup", { body })).body.data.jwt;
};

before(async () => {
  ({ api, stop } = await startApi());
  customer = await signup("customer");
  admin = await signup("admin");
  await mongoose.model("users").updateOne({ email: "admin@example.com" }, { role: "ADMIN" });
  product = (await api("POST", "/api/admin/products", { token: admin, body: PRODUCT })).body.data;
});

after(() => stop?.());

const assertError = (response, status) => {
  assert.equal(response.status, status, JSON.stringify(response.body));
  assert.equal(response.body.success, false);
  assert.equal(typeof response.body.message, "string");
};

describe("response format", () => {
  it("is the same for success", async () => {
    const { status, body } = await api("GET", "/api/products");
    assert.equal(status, 200);
    assert.deepEqual(Object.keys(body), ["success", "message", "data"]);
    assert.equal(body.data.content.length, 1);
  });

  it("is the same for errors", async () => {
    assertError(await api("GET", "/nope"), 404);
    assertError(await api("POST", "/auth/login", { body: "{broken" }), 400);
    assertError(await api("POST", "/api/cart", { body: { text: "x".repeat(1_100_000) } }), 413);
  });

  it("lists the invalid fields", async () => {
    const response = await api("POST", "/api/admin/products", { token: admin, body: {} });
    assertError(response, 400);
    assert.ok(response.body.errors.some(({ field }) => field === "title"));
  });
});

describe("requests that used to crash or hang the server", () => {
  const cases = [
    ["invalid product", "POST", "/api/admin/products", 400, {}],
    ["invalid product list", "POST", "/api/admin/products/creates", 400, {}],
    ["product list", "POST", "/api/admin/products/creates", 201, [PRODUCT]],
    ["list all orders", "GET", "/api/admin/orders", 200],
    ["confirm a malformed id", "PUT", "/api/admin/orders/bad/confirmed", 400],
    ["confirm a missing order", "PUT", `/api/admin/orders/${MISSING_ID}/confirmed`, 404],
    ["cancel a missing order", "PUT", `/api/admin/orders/${MISSING_ID}/cancel`, 404, { reason: "Test" }],
    ["delete a missing order", "DELETE", `/api/admin/orders/${MISSING_ID}/delete`, 404],
    ["review a malformed product id", "POST", "/api/reviews/create", 400, { productId: "bad", review: "x" }],
    ["rate without a product", "GET", "/api/ratings/create", 404],
    ["invalid colour pattern", "GET", "/api/products?color=(", 200],
  ];
  for (const [name, method, path, status, body] of cases) {
    it(name, async () => {
      const response = await api(method, path, { token: admin, body });
      assert.equal(response.status, status, JSON.stringify(response.body));
      assert.equal((await api("GET", "/")).status, 200, "server is still running");
    });
  }

  it("returns saved reviews instead of an empty object", async () => {
    const body = { productId: product._id, review: "Nice" };
    assert.equal((await api("POST", "/api/reviews/create", { token: customer, body })).body.data.review, "Nice");
    const [review] = (await api("GET", `/api/reviews/product/${product._id}`, { token: customer })).body.data;
    assert.equal(review.user.firstName, "customer");
    assert.equal(review.user.email, undefined);
  });

  it("updates a product", async () => {
    const response = await api("PATCH", `/api/admin/products/${product._id}`, { token: admin, body: { color: "Blue" } });
    assert.equal(response.body.data.color, "Blue");
  });
});

describe("access control", () => {
  const adminRoutes = [
    ["GET", "/user/allusers"],
    ["POST", "/api/admin/products"],
    ["POST", "/api/admin/products/creates"],
    ["PATCH", `/api/admin/products/${MISSING_ID}`],
    ["DELETE", `/api/admin/products/${MISSING_ID}`],
    ["GET", "/api/admin/orders"],
    ["PUT", `/api/admin/orders/${MISSING_ID}/confirmed`],
    ["PUT", `/api/admin/orders/${MISSING_ID}/ship`],
    ["PUT", `/api/admin/orders/${MISSING_ID}/out-for-delivery`],
    ["PUT", `/api/admin/orders/${MISSING_ID}/deliver`],
    ["PUT", `/api/admin/orders/${MISSING_ID}/cancel`],
    ["DELETE", `/api/admin/orders/${MISSING_ID}/delete`],
  ];
  for (const [method, path] of adminRoutes) {
    it(`${method} ${path} is for admins only`, async () => {
      assertError(await api(method, path), 401);
      assertError(await api(method, path, { token: customer }), 403);
    });
  }

  it("lets an admin in", async () => {
    const { status, body } = await api("GET", "/user/allusers", { token: admin });
    assert.equal(status, 200);
    assert.ok(body.data.content.every((user) => user.password === undefined));
  });

  it("rejects broken, foreign, expired and orphaned tokens", async () => {
    const secret = process.env.JWT_SECRET;
    const tokens = [
      "x.y.z",
      jwt.sign({ userId: MISSING_ID }, "a-secret-that-this-server-does-not-use"),
      jwt.sign({ userId: MISSING_ID }, secret, { expiresIn: -10 }),
      jwt.sign({ userId: MISSING_ID }, secret),
      jwt.sign({ userId: MISSING_ID }, "", { algorithm: "none" }),
    ];
    for (const token of tokens) assertError(await api("GET", "/user/profile", { token }), 401);
  });
});

describe("security headers, origins and limits", () => {
  it("sets headers and only allows the configured website", async () => {
    const allowed = await api("GET", "/", { headers: { origin: "http://localhost:3001" } });
    assert.equal(allowed.headers.get("access-control-allow-origin"), "http://localhost:3001");
    assert.equal(allowed.headers.get("x-powered-by"), null);
    assert.equal(allowed.headers.get("x-content-type-options"), "nosniff");
    const other = await api("GET", "/", { headers: { origin: "https://evil.example" } });
    assert.equal(other.headers.get("access-control-allow-origin"), null);
  });

  it("reports payment as unavailable without keys", async () => {
    assertError(await api("POST", `/api/payments/${MISSING_ID}`, { token: customer }), 503);
  });

  // Keep last: it uses up the login limit.
  it("blocks repeated failed logins with the same answer for every failure", async () => {
    const attempt = (email) => api("POST", "/auth/login", { body: { email, password: "wrong-password" } });
    const wrongPassword = await attempt("customer@example.com");
    const unknownEmail = await attempt("nobody@example.com");
    assertError(wrongPassword, 401);
    assert.deepEqual(wrongPassword.body, unknownEmail.body);
    let last;
    for (let i = 0; i < 5; i++) last = await attempt("customer@example.com");
    assertError(last, 429);
  });
});
