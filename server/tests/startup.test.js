import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { TEST_ENV } from "./helpers.js";

const run = (file, env) =>
  spawnSync(process.execPath, [fileURLToPath(new URL(file, import.meta.url))], {
    env: { ...process.env, ...TEST_ENV, ...env },
    encoding: "utf8",
    timeout: 20000,
  });

describe("startup", () => {
  it("stops with a clear message when settings are wrong", () => {
    const { status, stderr } = run("../src/server.js", { JWT_SECRET: "short", MONGO_URI: "" });
    assert.equal(status, 1);
    assert.match(stderr, /JWT_SECRET: must be at least 32 characters/);
    assert.match(stderr, /MONGO_URI/);
  });

  it("refuses to seed a database that is not local", () => {
    const { status, stderr } = run("../scripts/seed.js", { MONGO_URI: "mongodb://db.example.com/shop" });
    assert.equal(status, 1);
    assert.match(stderr, /only allowed on a local database/);
  });
});
