import assert from "node:assert/strict";
import { mock, test } from "node:test";
import { waitingForBag, waitingForWishlist } from "./waiting.ts";

const saved = new Map<string, string>();
Object.defineProperty(globalThis, "sessionStorage", {
  configurable: true,
  value: {
    getItem: (key: string) => saved.get(key) ?? null,
    setItem: (key: string, value: string) => saved.set(key, value),
    removeItem: (key: string) => saved.delete(key),
  },
});

test("gives the size once, and only to the right product", () => {
  waitingForBag.keep("shirt", "M");
  assert.equal(waitingForBag.take("shoes"), null);
  assert.equal(waitingForBag.take("shirt"), "M");
  assert.equal(waitingForBag.take("shirt"), null);
});

test("the bag and the wishlist do not mix", () => {
  waitingForWishlist.keep("shirt", "save");
  assert.equal(waitingForBag.take("shirt"), null);
  assert.equal(waitingForWishlist.take("shirt"), "save");
});

test("forgets it after half an hour", () => {
  mock.timers.enable({ apis: ["Date"] });
  waitingForBag.keep("shirt", "M");
  mock.timers.tick(31 * 60 * 1000);
  assert.equal(waitingForBag.take("shirt"), null);
  mock.timers.reset();
});

test("ignores damaged storage", () => {
  for (const text of ["", "null", "7", "{", "{}"]) {
    saved.set("add-after-login", text);
    assert.equal(waitingForBag.take("shirt"), null, text);
  }
});
