import assert from "node:assert/strict";
import { after as afterAll, before as beforeAll, it } from "node:test";
import mongoose from "mongoose";
import { startApi } from "./helpers.js";

let api;
let stop;

beforeAll(async () => {
  ({ api, stop } = await startApi({ AUTH_RATE_LIMIT_MAX: "2" }));
});
afterAll(() => stop?.());

it("signing up with many addresses works, but does not use up the emails of the shop", async () => {
  const signup = (email) =>
    api("POST", "/auth/signup", { body: { firstName: "Asha", lastName: "Rao", email, password: "password123" } });
  const answers = [];
  for (let i = 1; i <= 4; i += 1) answers.push(await signup(`user${i}@example.com`));
  assert.deepEqual(answers.map(({ status }) => status), [201, 201, 201, 201]);

  const waiting = await mongoose.model("emails").find().sort({ _id: 1 });
  assert.deepEqual(waiting.map(({ to }) => to), ["user1@example.com", "user2@example.com"]);
  const { jwt: token } = answers[3].body.data;
  assert.equal((await api("POST", "/user/email-confirmation", { token })).status, 429);
});
