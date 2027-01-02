import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import mongoose from "mongoose";
import { TEST_ENV } from "./helpers.js";

const run = (file, env) =>
  spawnSync(process.execPath, [fileURLToPath(new URL(file, import.meta.url))], {
    env: { ...process.env, ...TEST_ENV, ...env },
    encoding: "utf8",
    timeout: 20000,
  });

describe("startup", () => {
  it("stops with a clear message when settings are wrong", () => {
    const { status, stderr } = run("../src/server.ts", { JWT_SECRET: "short", MONGO_URI: "" });
    assert.equal(status, 1);
    assert.match(stderr, /JWT_SECRET: must be at least 32 characters/);
    assert.match(stderr, /MONGO_URI/);
  });

  it("needs the shop's address on a live server, for the invoices", () => {
    const { status, stderr } = run("../src/server.ts", { NODE_ENV: "production", SHOP_ADDRESS: "" });
    assert.equal(status, 1);
    assert.match(stderr, /SHOP_ADDRESS: is needed on a live server/);
  });

  it("needs an email service on a live server, and the address of the sender", () => {
    const live = { NODE_ENV: "production", SMTP_HOST: "" };
    assert.match(run("../src/server.ts", live).stderr, /SMTP_HOST: is needed on a live server/);
    assert.match(run("../src/server.ts", { SMTP_HOST: "smtp.example.com" }).stderr, /EMAIL_FROM: is needed together/);
  });

  it("does not start when a unique index cannot be created", async () => {
    const connection = await mongoose.createConnection(TEST_ENV.MONGO_URI).asPromise();
    try {
      const payment = { paymentId: "pay_1" };
      await connection.collection("orders").insertMany([{ orderNumber: "TA-1", payment }, { orderNumber: "TA-2", payment }]);
      const { status, stderr } = run("../src/server.ts", { PORT: "0" });
      assert.equal(status, 1, stderr);
      assert.match(stderr, /Could not start the server: .*duplicate key/);
    } finally {
      await connection.dropDatabase();
      await connection.close();
    }
  });

  it("refuses to seed a database that is not local", () => {
    const { status, stderr } = run("../scripts/seed.ts", { MONGO_URI: "mongodb://db.example.com/shop" });
    assert.equal(status, 1);
    assert.match(stderr, /only allowed on a local database/);
  });
});
