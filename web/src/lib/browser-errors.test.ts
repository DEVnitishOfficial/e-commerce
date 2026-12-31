import assert from "node:assert/strict";
import { test } from "node:test";
import { ApiError } from "./api/client.ts";
import { toReport } from "./browser-errors.ts";

test("reports our own errors, cut to what the API accepts", () => {
  assert.equal(toReport(new TypeError("x is undefined"))?.message, "x is undefined");
  assert.deepEqual(toReport("just a text"), { message: "just a text" });
  const long = new Error("m".repeat(900));
  long.stack = "s".repeat(9000);
  assert.deepEqual([toReport(long)?.message.length, toReport(long)?.stack?.length], [500, 4000]);
});

test("ignores what we cannot repair", () => {
  const extension = new Error("oops");
  extension.stack = "at chrome-extension://abc/page.js:1:1";
  for (const error of [extension, "Script error.", "", new ApiError(409, "Sold out")]) {
    assert.equal(toReport(error), undefined);
  }
});
