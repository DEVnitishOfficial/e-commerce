import assert from "node:assert/strict";
import { after as afterAll, before as beforeAll, beforeEach, describe, it } from "node:test";
import mongoose from "mongoose";
import { startApi } from "./helpers.js";

const DAY_MS = 24 * 60 * 60 * 1000;
const INDIA_MS = 5.5 * 60 * 60 * 1000;
const ADDRESS = {
  firstName: "Asha", lastName: "Rao", streetAddress: "12 MG Road", city: "Pune", state: "Maharashtra",
  zipCode: "411001", mobile: "9876543210",
};
let api;
let stop;
let admin;
let customer;
let count = 0;

const model = (name) => mongoose.model(name);
const signup = async (name) => {
  const body = { firstName: name, lastName: "Test", email: `${name}@example.com`, password: "password123" };
  return (await api("POST", "/auth/signup", { body })).body.data.jwt;
};
const read = async (days) => {
  const query = days ? `?days=${days}` : "";
  const response = await api("GET", `/api/admin/dashboard${query}`, { token: admin });
  assert.equal(response.status, 200, JSON.stringify(response.body));
  return response.body.data;
};
const dayOf = (date) => new Date(date.getTime() + INDIA_MS).toISOString().slice(0, 10);
const daysAgo = (days) => new Date(Date.now() - days * DAY_MS);
const midnight = () => new Date(Date.parse(`${dayOf(new Date())}T00:00:00Z`) - INDIA_MS);

// Saved directly, because an order of last week cannot be placed through the API.
const order = (createdAt, total, change = {}) =>
  model("orders").collection.insertOne({
    orderNumber: `TA-${++count}`, user: new mongoose.Types.ObjectId(), status: "PLACED", paymentMethod: "COD",
    items: [], shippingAddress: ADDRESS, totalItems: 1, totalPrice: total, totalDiscountedPrice: total, discount: 0,
    createdAt, ...change,
  });
const refund = (refundedAt, amount) =>
  model("returns").collection.insertOne({
    returnNumber: `RT-${++count}`, user: new mongoose.Types.ObjectId(), requestKey: String(count),
    status: "COMPLETED", refund: { amount, refundedAt },
  });
const newProduct = (title, quantities, change) =>
  model("products").create({
    title, description: "Cotton", brand: "Acme", color: "Green", imageUrl: "https://example.com/a.jpg", price: 1000,
    discountedPrice: 600, discountPercent: 40, category: new mongoose.Types.ObjectId(),
    sizes: Object.entries(quantities).map(([name, quantity]) => ({ name, quantity })),
    quantity: Object.values(quantities).reduce((a, b) => a + b, 0), ...change,
  });
const line = ({ _id, title }, quantity) => ({ product: _id, title, imageUrl: "https://example.com/a.jpg", quantity });

beforeAll(async () => {
  ({ api, stop } = await startApi());
  admin = await signup("admin");
  customer = await signup("customer");
  await model("users").updateOne({ email: "admin@example.com" }, { role: "ADMIN" });
});
beforeEach(() => Promise.all(["orders", "returns", "products"].map((name) => model(name).deleteMany({}))));
afterAll(() => stop?.());

describe("dashboard", () => {
  it("is only for the shop", async () => {
    assert.equal((await api("GET", "/api/admin/dashboard", { token: customer })).status, 403);
    assert.equal((await api("GET", "/api/admin/dashboard")).status, 401);
    for (const days of ["0", "8", "3650", "x"]) {
      assert.equal((await api("GET", `/api/admin/dashboard?days=${days}`, { token: admin })).status, 400, days);
    }
  });

  it("shows every day, also in a shop without orders", async () => {
    const { current, previous, daily, bestSellers, runningLow } = await read();
    const nothing = { sales: 0, orders: 0, refunded: 0 };
    assert.deepEqual([current, previous, bestSellers, runningLow], [nothing, nothing, [], []]);
    assert.equal(daily.length, 30);
    assert.equal(daily.at(-1).day, dayOf(new Date()));
    assert.equal(daily[0].day, dayOf(daysAgo(29)));
    assert.equal((await read(91)).daily.length, 91);
  });

  it("adds up what was sold, without unpaid and cancelled orders", async () => {
    const now = new Date();
    await order(now, 1000);
    await order(now, 500, { status: "DELIVERED" });
    await order(now, 7000, { status: "PENDING" });
    await order(now, 7000, { status: "CANCELLED" });
    const { current, daily } = await read(7);
    assert.deepEqual(current, { sales: 1500, orders: 2, refunded: 0 });
    assert.deepEqual(daily.at(-1), { day: dayOf(now), sales: 1500, orders: 2 });
  });

  it("starts a day at midnight in India", async () => {
    await order(midnight(), 100);
    await order(new Date(midnight().getTime() - 1), 30);
    const { daily } = await read(7);
    assert.deepEqual(daily.slice(-2).map(({ sales }) => sales), [30, 100]);
  });

  it("compares with the days before, until the same time of the day", async () => {
    const first = new Date(midnight().getTime() - 6 * DAY_MS);
    await order(first, 100);
    await order(new Date(first.getTime() - 1), 9000); // In neither: seven days ago, but later in the day.
    await order(new Date(daysAgo(7).getTime() - 60_000), 20);
    await order(new Date(first.getTime() - 7 * DAY_MS), 3);
    await order(new Date(first.getTime() - 7 * DAY_MS - 1), 9000);
    await refund(new Date(), 40);
    await refund(new Date(first.getTime() - 7 * DAY_MS), 50);
    const { current, previous } = await read(7);
    assert.deepEqual(current, { sales: 100, orders: 1, refunded: 40 });
    assert.deepEqual(previous, { sales: 23, orders: 2, refunded: 50 });
  });

  it("names the products that sell most, and those that run low", async () => {
    const plenty = await newProduct("Plenty", { M: 50 });
    const low = await newProduct("Low", { S: 2, M: 50 });
    const gone = await newProduct("Gone", { S: 0 });
    await newProduct("Hidden", { S: 0 }, { deletedAt: new Date() });
    await order(new Date(), 1, { items: [line(plenty, 5), line(gone, 2)] });
    await order(new Date(), 1, { items: [line(plenty, 1)] });
    await order(new Date(), 1, { items: [line(low, 9)], status: "CANCELLED" });

    const { bestSellers, runningLow } = await read(7);
    assert.deepEqual(bestSellers.map(({ title, pieces }) => [title, pieces]), [["Plenty", 6], ["Gone", 2]]);
    assert.deepEqual(
      runningLow.map(({ title, pieces, sizes }) => [title, pieces, sizes]),
      [["Gone", 2, [{ name: "S", quantity: 0 }]], ["Low", 0, [{ name: "S", quantity: 2 }]]]
    );
  });
});
