import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import mongoose from "mongoose";
import { startApi } from "./helpers.js";

const PASSWORD = "password123";
let api;
let stop;
let count = 0;

before(async () => {
  ({ api, stop } = await startApi({ AUTH_RATE_LIMIT_MAX: "1000" }));
});
after(() => stop?.());

const model = (name) => mongoose.model(name);
const readCookie = ({ headers }) =>
  headers.getSetCookie().find((cookie) => cookie.startsWith("refreshToken="));
const cookieValue = (response) => readCookie(response).split(";")[0];

const newUser = async (overrides) => {
  const body = {
    firstName: "Asha", lastName: "Rao", email: `user${++count}@example.com`, password: PASSWORD, ...overrides,
  };
  const response = await api("POST", "/auth/signup", { body });
  assert.equal(response.status, 201, JSON.stringify(response.body));
  return { email: body.email, token: response.body.data.jwt, cookie: cookieValue(response), response };
};
const login = (email, password = PASSWORD) => api("POST", "/auth/login", { body: { email, password } });
const refresh = (cookie) => api("POST", "/auth/refresh", { headers: { cookie } });
const profile = (token) => api("GET", "/user/profile", { token });

describe("signup", () => {
  it("creates the account, a cart and a session", async () => {
    const { response, token } = await newUser({ mobileNo: "9876543210" });
    assert.equal(response.body.data.user.firstName, "Asha");
    assert.equal(response.body.data.user.role, "USER");
    assert.equal(response.body.data.user.password, undefined);
    assert.equal((await api("GET", "/api/cart", { token })).status, 200);
    assert.match(readCookie(response), /HttpOnly/);
    assert.match(readCookie(response), /SameSite=Strict/);
  });

  it("ignores a role sent by the client", async () => {
    const { response } = await newUser({ role: "ADMIN" });
    assert.equal(response.body.data.user.role, "USER");
  });

  it("rejects invalid details and names the fields", async () => {
    const cases = [
      [{ password: "short" }, "password"],
      [{ password: "é".repeat(40) }, "password"],
      [{ email: "not-an-email" }, "email"],
      [{ email: { $ne: null } }, "email"],
      [{ firstName: "   " }, "firstName"],
      [{ mobileNo: "abc" }, "mobileNo"],
    ];
    for (const [change, field] of cases) {
      const body = { firstName: "A", lastName: "B", email: "bad@example.com", password: PASSWORD, ...change };
      const response = await api("POST", "/auth/signup", { body });
      assert.equal(response.status, 400, field);
      assert.deepEqual(response.body.errors.map((error) => error.field), [field]);
    }
    assert.equal(await model("users").countDocuments({ email: "bad@example.com" }), 0);
  });

  it("allows an email only once, even with other letter case or at the same moment", async () => {
    const { email } = await newUser();
    const body = { firstName: "A", lastName: "B", password: PASSWORD };
    const again = await api("POST", "/auth/signup", { body: { ...body, email: email.toUpperCase() } });
    assert.equal(again.status, 409);

    const race = { body: { ...body, email: "race@example.com" } };
    const results = await Promise.all([1, 2, 3].map(() => api("POST", "/auth/signup", race)));
    assert.deepEqual(results.map(({ status }) => status).sort(), [201, 409, 409]);
    assert.equal(await model("cart").countDocuments(), await model("users").countDocuments());
  });
});

describe("login", () => {
  it("accepts the right password and any letter case in the email", async () => {
    const { email } = await newUser();
    const response = await login(` ${email.toUpperCase()} `);
    assert.equal(response.status, 200);
    assert.equal((await profile(response.body.data.jwt)).body.data.email, email);
  });

  it("rejects a wrong password, an unknown email and a missing password", async () => {
    const { email } = await newUser();
    assert.equal((await login(email, "wrong-password")).status, 401);
    assert.equal((await login("nobody@example.com")).status, 401);
    assert.equal((await api("POST", "/auth/login", { body: { email } })).status, 400);
  });

  it("rejects MongoDB operators in place of text", async () => {
    await newUser();
    assert.equal((await login({ $ne: null })).status, 400);
    assert.equal((await login("user1@example.com", { $ne: null })).status, 400);
  });
});

describe("refresh and logout", () => {
  it("gives a new access token and a new cookie", async () => {
    const user = await newUser();
    const response = await refresh(user.cookie);
    assert.equal(response.status, 200);
    assert.notEqual(cookieValue(response), user.cookie);
    assert.equal((await profile(response.body.data.jwt)).status, 200);
  });

  it("rejects missing and invented tokens", async () => {
    const id = new mongoose.Types.ObjectId();
    for (const value of ["", "refreshToken=x", `refreshToken=${id}.abc`, "refreshToken=j%3A%7B%22a%22%3A1%7D"]) {
      assert.equal((await refresh(value)).status, 401, value);
    }
  });

  it("gives two tabs that refresh at once the same new token", async () => {
    const { cookie } = await newUser();
    const results = await Promise.all([refresh(cookie), refresh(cookie)]);
    assert.deepEqual(results.map(({ status }) => status), [200, 200]);
    assert.equal(cookieValue(results[0]), cookieValue(results[1]));
    assert.equal((await refresh(cookieValue(results[0]))).status, 200);
  });

  it("keeps the login when the new token never reached the browser", async () => {
    const { cookie } = await newUser();
    await refresh(cookie);
    const again = await refresh(cookie);
    assert.equal(again.status, 200);
    assert.equal((await profile(again.body.data.jwt)).status, 200);
    assert.equal((await refresh(cookieValue(again))).status, 200);
  });

  it("repeats only the last step, and does not extend the time for it", async () => {
    const { cookie } = await newUser();
    const id = cookie.slice("refreshToken=".length).split(".")[0];
    const second = cookieValue(await refresh(cookie));
    const { rotatedAt } = await model("sessions").findById(id);
    await refresh(cookie);
    assert.deepEqual((await model("sessions").findById(id)).rotatedAt, rotatedAt);
    await refresh(second);
    assert.equal((await refresh(cookie)).status, 401, "two steps old");
  });

  it("does not bring a login back after logging out", async () => {
    const { cookie } = await newUser();
    const current = cookieValue(await refresh(cookie));
    await api("POST", "/auth/logout", { headers: { cookie: current } });
    assert.equal((await refresh(cookie)).status, 401);
  });

  it("ends the session when an old token is used again", async () => {
    const { cookie } = await newUser();
    const current = cookieValue(await refresh(cookie));
    const id = current.slice("refreshToken=".length).split(".")[0];
    await model("sessions").updateOne({ _id: id }, { rotatedAt: new Date(Date.now() - 60_000) });
    assert.equal((await refresh(cookie)).status, 401);
    assert.equal((await refresh(current)).status, 401, "the newest token stops working too");
  });

  it("rejects an expired session", async () => {
    const { cookie } = await newUser();
    const id = cookie.slice("refreshToken=".length).split(".")[0];
    await model("sessions").updateOne({ _id: id }, { expiresAt: new Date(Date.now() - 1000) });
    assert.equal((await refresh(cookie)).status, 401);
  });

  it("logs out one device and leaves the others", async () => {
    const { email, cookie } = await newUser();
    const other = cookieValue(await login(email));
    const response = await api("POST", "/auth/logout", { headers: { cookie } });
    assert.equal(response.status, 200);
    assert.match(readCookie(response), /Expires=Thu, 01 Jan 1970/);
    assert.equal((await refresh(cookie)).status, 401);
    assert.equal((await refresh(other)).status, 200);
    assert.equal((await api("POST", "/auth/logout")).status, 200, "logging out twice is fine");
  });

  it("stores only hashes", async () => {
    const { cookie } = await newUser();
    const [id, secret] = cookie.slice("refreshToken=".length).split(".");
    const session = await model("sessions").findById(id).lean();
    assert.ok(!JSON.stringify(session).includes(secret));
  });
});

describe("profile", () => {
  it("updates only the fields that were sent", async () => {
    const { token } = await newUser();
    const response = await api("PATCH", "/user/profile", { token, body: { firstName: "Meera" } });
    assert.equal(response.status, 200);
    const { firstName, lastName } = (await profile(token)).body.data;
    assert.deepEqual({ firstName, lastName }, { firstName: "Meera", lastName: "Rao" });
  });

  it("removes the mobile number with null, and only then", async () => {
    const { token } = await newUser({ mobileNo: "9876543210" });
    const update = async (body) => (await api("PATCH", "/user/profile", { token, body })).body.data.mobileNo;
    assert.equal(await update({ firstName: "Meera" }), "9876543210");
    assert.equal(await update({ mobileNo: null }), undefined);
    const saved = await api("GET", "/user/profile", { token });
    assert.equal("mobileNo" in saved.body.data, false, "it is gone from the database as well");
    assert.equal(await update({ mobileNo: "9876500000" }), "9876500000");
  });

  it("refuses role, email, empty and anonymous changes", async () => {
    const { token } = await newUser();
    for (const body of [{ role: "ADMIN" }, { firstName: "X", email: "new@example.com" }, {}, { firstName: "" }]) {
      assert.equal((await api("PATCH", "/user/profile", { token, body })).status, 400, JSON.stringify(body));
    }
    assert.equal((await profile(token)).body.data.role, "USER");
    assert.equal((await api("PATCH", "/user/profile", { body: { firstName: "X" } })).status, 401);
  });
});

describe("change password", () => {
  const change = (token, currentPassword, newPassword) =>
    api("PUT", "/user/password", { token, body: { currentPassword, newPassword } });

  it("logs out every other device and keeps this one", async () => {
    const { email, token, cookie } = await newUser();
    // Access tokens store whole seconds, so move to the next second first.
    await new Promise((resolve) => setTimeout(resolve, 1100));
    const response = await change(token, PASSWORD, "new-password-1");
    assert.equal(response.status, 200, JSON.stringify(response.body));

    assert.equal((await profile(token)).status, 401, "old access token");
    assert.equal((await refresh(cookie)).status, 401, "old refresh token");
    assert.equal((await profile(response.body.data.jwt)).status, 200, "new access token");
    assert.equal((await refresh(cookieValue(response))).status, 200, "new refresh token");
    assert.equal((await login(email)).status, 401, "old password");
    assert.equal((await login(email, "new-password-1")).status, 200, "new password");
  });

  it("rejects a wrong, weak or unchanged password", async () => {
    const { email, token } = await newUser();
    assert.equal((await change(token, "wrong-password", "new-password-1")).status, 400);
    assert.equal((await change(token, PASSWORD, "short")).status, 400);
    assert.equal((await change(token, PASSWORD, PASSWORD)).status, 400);
    assert.equal((await change(undefined, PASSWORD, "new-password-1")).status, 401);
    assert.equal((await login(email)).status, 200);
  });
});

describe("user list", () => {
  it("is split into pages for admins and closed to customers", async () => {
    const { email, token } = await newUser();
    await newUser();
    assert.equal((await api("GET", "/user/allusers", { token })).status, 403);
    await model("users").updateOne({ email }, { role: "ADMIN" });

    const list = (query) => api("GET", `/user/allusers?${query}`, { token });
    const first = (await list("pageSize=1")).body.data;
    const second = (await list("pageSize=1&pageNumber=2")).body.data;
    assert.equal(first.content.length, 1);
    assert.equal(first.totalPages, first.totalItems);
    assert.notEqual(first.content[0]._id, second.content[0]._id);
    assert.equal(first.content[0].password, undefined);
    for (const query of ["pageSize=1000", "pageNumber=0", "pageSize[$gt]=1"]) {
      assert.equal((await list(query)).status, 400, query);
    }
  });

  it("finds customers by name, email or number, and counts their orders", async () => {
    const { email, token } = await newUser();
    await model("users").updateOne({ email }, { role: "ADMIN" });
    const known = await model("users").create({
      firstName: "Zubeda", lastName: "De Souza", email: "zubeda.find@example.com", password: "x", mobileNo: "9123456780",
    });
    await model("orders").collection.insertMany([1, 2].map((n) => ({ user: known._id, orderNumber: `TA-count-${n}` })));

    const find = async (search) =>
      (await api("GET", `/user/allusers?search=${encodeURIComponent(search)}`, { token })).body.data.content;
    for (const search of ["zubeda", "SOUZA", "zubeda souza", "zubeda.find@", "345678", " Zubeda "]) {
      const found = await find(search);
      assert.deepEqual(found.map(({ email, orderCount }) => [email, orderCount]), [["zubeda.find@example.com", 2]], search);
    }
    for (const search of ["ubeda", "zubeda nobody", ".*", "("]) {
      assert.deepEqual(await find(search), [], search);
    }
    assert.ok((await find("")).length > 1, "no text means everyone");
    assert.equal((await api("GET", "/user/allusers?search[$ne]=x", { token })).status, 400);
  });
});
