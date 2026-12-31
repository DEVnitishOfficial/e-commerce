import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import mongoose from "mongoose";
import { startApi } from "./helpers.js";

const KEY = "the-key-of-our-own-website-0123456789";
let api;
let stop;

before(async () => {
  ({ api, stop } = await startApi({ RATE_LIMIT_MAX: "3", WEBSITE_KEY: KEY, TRUST_PROXY: "1" }));
});
after(() => stop?.());

const from = (address, headers) => api("GET", "/", { headers: { "x-forwarded-for": address, ...headers } });

describe("request limits behind a proxy", () => {
  it("counts every customer alone, also when they invent an address", async () => {
    for (let i = 0; i < 3; i += 1) assert.equal((await from("203.0.113.1")).status, 200);
    assert.equal((await from("203.0.113.1")).status, 429);
    assert.equal((await from(`10.0.0.9, 203.0.113.1`)).status, 429, "only the proxy's own entry counts");
    assert.equal((await from("203.0.113.2")).status, 200);
  });

  it("gives our own website more, but only with the right key", async () => {
    const visit = (key) => from("203.0.113.3", { "x-website-key": key });
    for (let i = 0; i < 10; i += 1) assert.equal((await visit(KEY)).status, 200);
    const guesses = [];
    for (let i = 0; i < 4; i += 1) guesses.push((await visit("a-guess")).status);
    assert.deepEqual(guesses, [200, 200, 200, 429]);
  });
});

describe("health", () => {
  it("is always answered, and says when the database is gone", async (t) => {
    for (let i = 0; i < 5; i += 1) assert.equal((await api("GET", "/health")).status, 200);
    t.mock.method(mongoose.connection.db, "command", async () => {
      throw new Error("no answer");
    });
    const { status, body } = await api("GET", "/health");
    assert.deepEqual([status, body.message], [503, "The database cannot be reached"]);
  });
});

describe("errors from browsers", () => {
  const report = (body) => api("POST", "/api/client-errors", { body, headers: { "x-website-key": KEY } });

  it("are written as one line, without what was searched for", async (t) => {
    const log = t.mock.method(console, "error", () => {});
    const { status } = await report({ message: "x is undefined\nfake log line", page: "/products?query=secret#a" });
    assert.equal(status, 200);
    const [text, line] = log.mock.calls[0].arguments;
    assert.equal(text, "Error in a browser:");
    assert.doesNotMatch(line, /\n|secret/);
    assert.equal(JSON.parse(line).page, "/products");
  });

  it("are refused when they are too long or too many", async (t) => {
    t.mock.method(console, "error", () => {});
    assert.equal((await report({ message: "x".repeat(501), page: "/" })).status, 400);
    const statuses = new Set();
    for (let i = 0; i < 31; i += 1) statuses.add((await report({ message: "x", page: "/" })).status);
    assert.deepEqual([...statuses], [200, 429]);
  });
});
