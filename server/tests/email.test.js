import assert from "node:assert/strict";
import { after as afterAll, before as beforeAll, beforeEach, describe, it } from "node:test";
import { readdir, readFile, rm } from "node:fs/promises";
import path from "node:path";
import mongoose from "mongoose";
import { startApi } from "./helpers.js";

const PASSWORD = "password123";
let api;
let stop;
let sendDueEmails;
let count = 0;
const model = (name) => mongoose.model(name);

beforeAll(async () => {
  ({ api, stop } = await startApi({ AUTH_RATE_LIMIT_MAX: "1000" }));
  ({ sendDueEmails } = await import("../src/services/email.service.ts"));
});
beforeEach(() => model("emails").deleteMany({}));
afterAll(() => stop?.());

/** Sends everything that is waiting, and gives it back in the order of sending. */
const readMails = async () => {
  const folder = process.env.EMAIL_FOLDER;
  await rm(folder, { recursive: true, force: true });
  await sendDueEmails();
  const names = (await readdir(folder).catch(() => [])).filter((name) => name.endsWith(".txt")).sort();
  return Promise.all(
    names.map(async (name) => {
      const text = await readFile(path.join(folder, name), "utf8");
      const html = await readFile(path.join(folder, name.replace(".txt", ".html")), "utf8");
      const [, to, subject] = text.match(/^To: (.*)\nSubject: (.*)\n/);
      return { to, subject, text, html, token: text.match(/#token=([\w-]+)/)?.[1] };
    })
  );
};
const subjects = async () => (await readMails()).map(({ subject }) => subject);

const signup = async () => {
  const email = `user${++count}@example.com`;
  const body = { firstName: "Asha", lastName: "Rao", email, password: PASSWORD };
  const response = await api("POST", "/auth/signup", { body });
  assert.equal(response.status, 201, JSON.stringify(response.body));
  return { email, token: response.body.data.jwt, cookie: response.headers.getSetCookie()[0].split(";")[0] };
};
const post = (path, body, token) => api("POST", path, { body, token });
const isConfirmed = async (token) => (await api("GET", "/user/profile", { token })).body.data.isEmailConfirmed;
const login = (email, password) => post("/auth/login", { email, password });

describe("confirming an email address", () => {
  it("sends a link after signing up, without the name that was typed in", async () => {
    const { email, token } = await signup();
    assert.equal(await isConfirmed(token), false);
    const [mail, ...others] = await readMails();
    assert.deepEqual([mail.to, others.length], [email, 0]);
    assert.doesNotMatch(mail.text, /Asha|Rao/);

    for (let i = 0; i < 2; i += 1) assert.equal((await post("/auth/confirm-email", { token: mail.token })).status, 200);
    assert.equal(await isConfirmed(token), true);
    assert.equal((await post("/user/email-confirmation", {}, token)).status, 409);
  });

  it("sends it again, but does not fill a mailbox", async () => {
    const { token } = await signup();
    const statuses = [];
    for (let i = 0; i < 3; i += 1) statuses.push((await post("/user/email-confirmation", {}, token)).status);
    assert.deepEqual(statuses, [200, 200, 429]);
    assert.equal((await readMails()).length, 3);
    assert.equal((await post("/user/email-confirmation", {})).status, 401);
  });
});

describe("a forgotten password", () => {
  const ask = (email) => post("/auth/forgot-password", { email });

  it("gives the same answer for every address, and writes only to customers", async () => {
    const { email } = await signup();
    await readMails();
    const [known, unknown] = [await ask(email.toUpperCase()), await ask("nobody@example.com")];
    assert.deepEqual([known.status, known.body], [200, unknown.body]);
    assert.deepEqual((await readMails()).map(({ to }) => to), [email]);
  });

  it("can be replaced once with the link, which ends every login", async () => {
    const { email, token, cookie } = await signup();
    await readMails();
    await ask(email);
    await ask(email);
    const [first, second] = await readMails();
    assert.equal(await model("usertokens").exists({ tokenHash: first.token }), null, "only a hash is stored");
    assert.doesNotMatch(JSON.stringify(await model("emails").find()), new RegExp(first.token));

    const change = (secret, newPassword = "another-password") =>
      post("/auth/reset-password", { token: secret, newPassword });
    assert.equal((await change(first.token, "short")).status, 400);
    const both = await Promise.all([change(first.token), change(first.token)]);
    assert.deepEqual(both.map(({ status }) => status).sort(), [200, 400]);
    assert.equal((await change(second.token)).status, 400, "the other link stops working too");

    assert.equal((await login(email, PASSWORD)).status, 401);
    assert.equal((await login(email, "another-password")).status, 200);
    assert.equal((await api("POST", "/auth/refresh", { headers: { cookie } })).status, 401);
    assert.equal((await api("GET", "/user/profile", { token })).status, 401);
    const [notice] = await readMails();
    assert.equal(notice.subject, "Your password was changed");
    assert.equal((await login(email, "another-password")).body.data.user.isEmailConfirmed, true);
  });

  it("refuses links that are wrong, too old or for something else", async () => {
    const { email } = await signup();
    const [{ token: forEmail }] = await readMails();
    await ask(email);
    const [{ token }] = await readMails();
    await model("usertokens").updateMany({ purpose: "RESET_PASSWORD" }, { expiresAt: new Date(Date.now() - 1) });
    for (const wrong of [token, forEmail, "x".repeat(43), "x", { $ne: null }, undefined]) {
      const { status } = await post("/auth/reset-password", { token: wrong, newPassword: "another-password" });
      assert.equal(status, 400, String(wrong));
    }
    assert.equal((await post("/auth/confirm-email", { token })).status, 400);
    assert.equal((await login(email, PASSWORD)).status, 200);
  });

  it("does not fill the mailbox of another person", async () => {
    const { email } = await signup();
    await readMails();
    for (let i = 0; i < 5; i += 1) assert.equal((await ask(email)).status, 200);
    assert.equal((await readMails()).length, 3);
  });

  it("counts requests at the same moment too", async () => {
    const { email, token } = await signup();
    await readMails();
    await Promise.all(Array.from({ length: 6 }, () => ask(email)));
    assert.equal((await readMails()).length, 3);
    const again = await Promise.all(Array.from({ length: 4 }, () => post("/user/email-confirmation", {}, token)));
    assert.deepEqual(again.map(({ status }) => status).sort(), [200, 200, 429, 429]);
    assert.equal((await readMails()).length, 2);

    await model("emailslots").updateMany({}, { expiresAt: new Date(Date.now() - 1) });
    await ask(email);
    assert.equal((await readMails()).length, 1, "after an hour there is room again");
  });

  it("gives no login to someone who used the old password at the same moment", async () => {
    const { createSession } = await import("../src/services/session.service.ts");
    const { email } = await signup();
    await readMails();
    // The old password was checked just before the new one was saved.
    const user = await model("users").findOne({ email });
    await ask(email);
    const [{ token }] = await readMails();
    assert.equal((await post("/auth/reset-password", { token, newPassword: "another-password" })).status, 200);
    const { refreshToken } = await createSession(user);
    const headers = { cookie: `refreshToken=${refreshToken}` };
    assert.equal((await api("POST", "/auth/refresh", { headers })).status, 401);
    assert.equal(await model("sessions").countDocuments({ user: user._id }), 0);

    // Also not with the previous token, which still works for a few seconds after a refresh.
    const { body, headers: answer } = await login(email, "another-password");
    const cookie = answer.getSetCookie()[0].split(";")[0];
    assert.equal((await api("POST", "/auth/refresh", { headers: { cookie } })).status, 200);
    await model("sessions").updateMany({ user: body.data.user._id }, { passwordVersion: 1 });
    assert.equal((await api("POST", "/auth/refresh", { headers: { cookie } })).status, 401);
  });
});

it("does not let an unconfirmed account fill the mailbox of its address", async () => {
  const { email, token } = await signup();
  await readMails();
  const user = await model("users").findOne({ email });
  const { queueEmail } = await import("../src/services/email.service.ts");

  let [jwt, currentPassword] = [token, PASSWORD];
  for (let i = 1; i <= 5; i += 1) {
    const body = { currentPassword, newPassword: `new-password-${i}` };
    const response = await api("PUT", "/user/password", { token: jwt, body });
    assert.equal(response.status, 200);
    [jwt, currentPassword] = [response.body.data.jwt, body.newPassword];
  }
  assert.equal((await readMails()).length, 3, "the first warnings arrive");

  const order = await model("orders").collection.insertOne({
    user: user._id, orderNumber: "TA-1", items: [], totalDiscountedPrice: 1, paymentMethod: "COD", shippingAddress: {},
  });
  const write = async (times) => {
    for (let i = 0; i < times; i += 1) await queueEmail("ORDER_PLACED", { user: user._id, order: order.insertedId });
    return (await readMails()).length;
  };
  assert.equal(await write(12), 10);

  // An email that failed before it was counted is still counted later, and one that was counted is sent for sure.
  const again = { sendAt: new Date(), tries: 1 };
  await model("emails").updateMany({ kind: "ORDER_PLACED", sentAt: null }, again);
  assert.equal((await readMails()).length, 0);
  await model("emails").updateOne({ kind: "ORDER_PLACED", isCounted: true }, again);
  assert.equal((await readMails()).length, 1);
  await model("users").updateOne({ _id: user._id }, { emailConfirmedAt: new Date() });
  assert.equal(await write(12), 12, "a confirmed address gets everything");
});

it("tells the customer when the password was changed in the account", async () => {
  const { email, token } = await signup();
  await readMails();
  const body = { currentPassword: PASSWORD, newPassword: "another-password" };
  assert.equal((await api("PUT", "/user/password", { token, body })).status, 200);
  const [mail] = await readMails();
  assert.deepEqual([mail.to, mail.subject], [email, "Your password was changed"]);
});

describe("orders and returns", () => {
  let admin;
  let customer;
  let product;

  beforeAll(async () => {
    admin = await signup();
    customer = await signup();
    await model("users").updateOne({ email: admin.email }, { role: "ADMIN" });
    await model("users").updateOne({ email: customer.email }, { emailConfirmedAt: new Date() });
    const body = {
      title: "Shirt <b>new</b>", description: "A sample product", brand: "Acme", color: "Green", price: 1000,
      imageUrl: "https://example.com/a.jpg", sizes: [{ name: "M", quantity: 50 }, { name: "L", quantity: 50 }],
      category: ["Men", "Clothing", "Shirts"],
    };
    product = (await post("/api/admin/products", body, admin.token)).body.data;
  });

  const expectOk = ({ status, body }) => {
    assert.ok(status < 300, JSON.stringify(body));
    return body.data;
  };
  const order = async ({ token }) => {
    const address = expectOk(
      await post("/api/addresses", {
        firstName: "Asha", lastName: "Rao", streetAddress: "12 MG Road", city: "Pune", state: "Maharashtra",
        zipCode: "411001", mobile: "9876543210",
      }, token)
    );
    const item = { productId: product._id, size: "M", quantity: 2 };
    const bag = expectOk(await api("PUT", "/api/cart/add", { token, body: item }));
    const expectedTotal = bag.totalDiscountedPrice;
    return expectOk(await post("/api/orders", { addressId: address._id, paymentMethod: "COD", expectedTotal }, token));
  };
  const shop = async (path, body) => expectOk(await api("PUT", `/api/admin/${path}`, { token: admin.token, body }));
  const SHIPMENT = { courier: "Delhivery", trackingNumber: "DL12345", expectedDelivery: "2099-01-31" };
  const deliver = async (id) => {
    await shop(`orders/${id}/confirmed`);
    await shop(`orders/${id}/ship`, SHIPMENT);
    await shop(`orders/${id}/out-for-delivery`);
    await shop(`orders/${id}/deliver`);
  };

  it("writes at each step, and never lets a text become HTML", async () => {
    const { _id, orderNumber } = await order(customer);
    const [placed] = await readMails();
    assert.equal(placed.subject, `Your order ${orderNumber} is placed`);
    assert.match(placed.text, /Thank you, Asha[\s\S]*Size M, quantity 2[\s\S]*₹2,000[\s\S]*12 MG Road/);
    assert.match(placed.text, new RegExp(`http://localhost:3001/account/orders/${_id}`));
    assert.doesNotMatch(placed.html, /<b>new/);

    await deliver(_id);
    const mails = await readMails();
    assert.deepEqual(mails.map(({ subject }) => subject), [
      `Your order ${orderNumber} is on its way`,
      `Your order ${orderNumber} is out for delivery`,
      `Your order ${orderNumber} was delivered`,
    ]);
    assert.match(mails[0].text, /Saturday,? 31 January[\s\S]*Delhivery[\s\S]*DL12345/);
  });

  it("writes nothing personal to an address that is not confirmed", async () => {
    const stranger = await signup();
    await readMails();
    await order(stranger);
    const [mail] = await readMails();
    assert.equal(mail.to, stranger.email);
    assert.doesNotMatch(mail.text, /Asha|MG Road/);
  });

  it("says who cancelled the order and why", async () => {
    const own = await order(customer);
    expectOk(await api("PUT", `/api/orders/${own._id}/cancel`, { token: customer.token, body: { reason: "secret" } }));
    const byShop = await order(customer);
    await shop(`orders/${byShop._id}/cancel`, { reason: "The colour is sold out" });
    const [, first, , second] = await readMails();
    assert.match(first.text, /You cancelled this order\.\n\nYou have nothing to pay/);
    assert.doesNotMatch(first.text, /secret/);
    assert.match(second.text, /The reason: The colour is sold out/);
  });

  it("writes nothing when the change did not happen", async () => {
    const { _id } = await order(customer);
    await readMails();
    const { status } = await api("PUT", `/api/admin/orders/${_id}/deliver`, { token: admin.token });
    assert.equal(status, 409);
    assert.equal(await model("emails").countDocuments({ sendAt: { $ne: null } }), 0);
  });

  it("writes about a refund and a replacement", async () => {
    const { _id, items } = await order(customer);
    await deliver(_id);
    await readMails();
    const ask = async (change) => {
      const body = { reason: "WRONG_SIZE", requestKey: crypto.randomUUID(), ...change };
      return expectOk(await post(`/api/orders/${_id}/returns`, body, customer.token));
    };
    const line = { itemId: items[0]._id, quantity: 1 };
    const refund = await ask({ kind: "REFUND", items: [line], upiId: "asha@upi" });
    const change = await ask({ kind: "REPLACEMENT", items: [{ ...line, newSize: "L" }] });
    const [first, second] = await readMails();
    assert.match(first.text, /You get: ₹1,000/);
    assert.match(second.text, /New: Size L/);

    const today = new Date(Date.now() + 5.5 * 60 * 60 * 1000).toISOString().slice(0, 10);
    for (const { _id: id } of [refund, change]) {
      await shop(`returns/${id}/approve`, { courier: "Delhivery", pickupOn: today });
      await shop(`returns/${id}/receive`, { restock: true });
    }
    await shop(`returns/${refund._id}/refund`, { reference: "123456789012" });
    await shop(`returns/${change._id}/ship`, SHIPMENT);
    await shop(`returns/${change._id}/deliver`);
    const mails = await subjects();
    assert.equal(mails.length, 4);
    assert.match(mails[0], /^Pickup for your return RT-/);
    assert.match(mails[2], /^Your refund of ₹1,000/);
    assert.match(mails[3], /^Your replacement for TA-\d+ is on its way/);
  });
});
