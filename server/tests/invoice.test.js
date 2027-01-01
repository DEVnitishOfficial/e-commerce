import assert from "node:assert/strict";
import { after as afterAll, before as beforeAll, describe, it } from "node:test";
import mongoose from "mongoose";
import PDFDocument from "pdfkit";
import { startApi } from "./helpers.js";

const ADDRESS = {
  firstName: "Asha", lastName: "Rao", streetAddress: "12 MG Road", city: "Pune", state: "Maharashtra",
  zipCode: "411001", mobile: "9876543210",
};
let api;
let stop;
let admin;
let customer;
let product;
let invoices;
let createInvoicePdf;

const model = (name) => mongoose.model(name);
const signup = async (name) => {
  const body = { firstName: name, lastName: "Test", email: `${name}@example.com`, password: "password123" };
  const token = (await api("POST", "/auth/signup", { body })).body.data.jwt;
  const call = (method, path, data) => api(method, path, { token, body: data });
  const addressId = (await call("POST", "/api/addresses", ADDRESS)).body.data._id;
  return { call, addressId };
};
const newOrder = async () => {
  await customer.call("PUT", "/api/cart/add", { productId: product._id, size: "M", quantity: 2 });
  const body = { addressId: customer.addressId, paymentMethod: "COD", expectedTotal: 1200 };
  const response = await customer.call("POST", "/api/orders", body);
  assert.equal(response.status, 201, JSON.stringify(response.body));
  return response.body.data;
};
const confirm = (id) => admin.call("PUT", `/api/admin/orders/${id}/confirmed`);
const newConfirmed = async () => (await confirm((await newOrder())._id)).body.data;
const download = (id, who = customer) => who.call("GET", `/api/orders/${id}/invoice`);
const countOf = ({ number }) => Number(number.slice(-5));

/** Draws the invoice and gives back what was written on it, and how many pages it has. */
const draw = async (t, order) => {
  const written = [];
  const { text } = PDFDocument.prototype;
  const spy = t.mock.method(PDFDocument.prototype, "text", function write(line, ...rest) {
    written.push({ line, font: this._font.name, top: rest[1] });
    const result = text.call(this, line, ...rest);
    written.at(-1).end = this.y;
    return result;
  });
  const pages = t.mock.method(PDFDocument.prototype, "addPage");
  const file = await createInvoicePdf(order, order.invoice);
  spy.mock.restore();
  pages.mock.restore();
  assert.equal(file.subarray(0, 5).toString(), "%PDF-");
  return { lines: written.map(({ line }) => line), written, pages: pages.mock.callCount() };
};

beforeAll(async () => {
  ({ api, stop } = await startApi());
  invoices = await import("../src/services/invoice.service.ts");
  ({ default: createInvoicePdf } = await import("../src/services/invoicePdf.ts"));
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

describe("invoice", () => {
  it("is there once the shop has confirmed the order", async () => {
    const order = await newOrder();
    assert.equal(order.invoice, null);
    assert.equal((await download(order._id)).status, 409);

    const { invoice } = (await confirm(order._id)).body.data;
    assert.match(invoice.number, /^INV-\d{4}-\d{5}$/);
    assert.deepEqual(Object.keys(invoice), ["number", "issuedAt"]);
    for (const who of [customer, admin]) {
      const { status, headers, body } = await download(order._id, who);
      assert.equal(status, 200);
      assert.equal(headers.get("content-disposition"), `attachment; filename="${invoice.number}.pdf"`);
      assert.equal(headers.get("cache-control"), "private, no-store");
      assert.equal(body.subarray(0, 5).toString(), "%PDF-");
    }
  });

  it("is not for visitors or other customers", async () => {
    const { _id } = await newConfirmed();
    const stranger = await signup("stranger");
    assert.equal((await download(_id, stranger)).status, 404);
    assert.equal((await api("GET", `/api/orders/${_id}/invoice`)).status, 401);
    assert.equal((await download("abc")).status, 400);
  });

  it("is numbered without gaps, also when many orders are confirmed together", async () => {
    const last = countOf((await newConfirmed()).invoice);
    const orders = [];
    for (let i = 0; i < 5; i += 1) orders.push(await newOrder());
    // Each one twice. The second try is refused, and must not use up a number.
    const answers = await Promise.all([...orders, ...orders].map(({ _id }) => confirm(_id)));
    const numbers = answers.filter(({ status }) => status === 200).map(({ body }) => countOf(body.data.invoice));
    assert.deepEqual(numbers.sort((a, b) => a - b), [1, 2, 3, 4, 5].map((step) => last + step));
    assert.equal(countOf((await newConfirmed()).invoice), last + 6);
  });

  it("is kept when the order is cancelled, and says so", async (t) => {
    const { _id, invoice } = await newConfirmed();
    await customer.call("PUT", `/api/orders/${_id}/cancel`, {});
    assert.equal((await admin.call("DELETE", `/api/admin/orders/${_id}/delete`)).status, 409);
    const order = await model("orders").findById(_id);
    assert.equal(order.invoice.number, invoice.number);
    assert.ok((await draw(t, order)).lines.some((line) => /no longer valid/.test(line)));
  });

  it("is added to orders from before there were invoices, the oldest first", async () => {
    const orders = [await newConfirmed(), await newConfirmed()];
    const placed = await newOrder();
    const cancelled = await newOrder();
    await customer.call("PUT", `/api/orders/${cancelled._id}/cancel`, {});
    const ids = orders.map(({ _id }) => _id);
    await model("orders").updateMany({ _id: { $in: ids } }, { $unset: { invoice: 1 } });

    await Promise.all([invoices.issueMissingInvoices(), invoices.issueMissingInvoices()]);
    const read = async (id) => (await model("orders").findById(id)).invoice;
    const [first, second] = [await read(ids[0]), await read(ids[1])];
    assert.equal(countOf(second), countOf(first) + 1);
    await invoices.issueMissingInvoices();
    assert.equal((await read(ids[0])).number, first.number);
    for (const { _id } of [placed, cancelled]) assert.equal(await read(_id), undefined);
  });
});

describe("what is on the invoice", () => {
  const order = (items, change) => ({
    orderNumber: "TA-10245", createdAt: new Date("2027-01-02T20:00:00Z"), status: "CONFIRMED", paymentMethod: "COD",
    shippingAddress: ADDRESS, items, totalItems: 3, totalPrice: 3000, discount: 800, totalDiscountedPrice: 2000,
    coupon: { code: "WELCOME", discount: 200 },
    invoice: {
      number: "INV-2627-00007", issuedAt: new Date("2027-01-02T20:00:00Z"),
      seller: { name: "Old name", address: "1 Old Street" },
    },
    ...change,
  });
  const kurta = {
    title: "Kurta", brand: "Acme", color: "Green", size: "M", quantity: 2, unitPrice: 1000, unitDiscountedPrice: 600,
  };
  const cap = { ...kurta, title: "Cap", size: "ONE SIZE", quantity: 1, unitDiscountedPrice: 1000 };

  it("adds up, and names the seller of that day", async (t) => {
    const { lines, pages } = await draw(t, order([kurta, cap]));
    for (const expected of [
      "INV-2627-00007", "3 January 2027", "TA-10245", "Cash on delivery", "Old name", "1 Old Street", "Asha Rao",
      "Acme, Green, size M", "−₹800", "₹1,200", "Acme, Green, one size", "–", "3 items", "₹2,200",
      "Coupon WELCOME", "−₹200", "₹2,000",
    ]) {
      assert.ok(lines.includes(expected), `${expected} is missing in ${lines.join(" | ")}`);
    }
    assert.equal(pages, 1);
    assert.ok(!lines.some((line) => /undefined|null|NaN|cancelled/.test(line)));
  });

  it("leaves room for a long name of the shop", async (t) => {
    const name = "Western Weavers Worldwide Wholesale Womenswear Workshop";
    const invoice = { ...order([]).invoice, seller: { name } };
    const { written } = await draw(t, order([kurta], { invoice }));
    const find = (text) => written.find(({ line }) => line === text);
    assert.ok(find("Sold by").top > find(name.toLowerCase()).end);
  });

  it("repeats the head of the table on every page", async (t) => {
    const { lines, pages } = await draw(t, order(Array.from({ length: 50 }, () => kurta)));
    assert.ok(pages > 1);
    assert.equal(lines.filter((line) => line === "Quantity").length, pages);
    assert.ok(lines.includes(`INV-2627-00007, page ${pages} of ${pages}`));
  });

  it("can write names in Hindi", async (t) => {
    const { written } = await draw(t, order([{ ...kurta, title: "रेशमी साड़ी" }]));
    assert.match(written.find(({ line }) => line === "रेशमी साड़ी").font, /NotoSans/);
    assert.match(written.find(({ line }) => line === "Asha Rao").font, /Archivo/);
  });

  it("starts a new year of numbers on the first of April in India", async () => {
    const { financialYear } = await import("../src/utils/day.ts");
    assert.equal(financialYear(new Date("2027-03-31T18:29:59Z")), "2627");
    assert.equal(financialYear(new Date("2027-03-31T18:30:00Z")), "2728");
    assert.equal(financialYear(new Date("2099-12-31T00:00:00Z")), "9900");
  });
});
