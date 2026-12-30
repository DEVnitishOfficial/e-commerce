import assert from "node:assert/strict";
import { mock, test } from "node:test";
import { keepWaiting, takeWaiting } from "./waiting-item.ts";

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
  keepWaiting("shirt", "M");
  assert.equal(takeWaiting("shoes"), null);
  assert.equal(takeWaiting("shirt"), "M");
  assert.equal(takeWaiting("shirt"), null);
});

test("forgets it after half an hour", () => {
  mock.timers.enable({ apis: ["Date"] });
  keepWaiting("shirt", "M");
  mock.timers.tick(31 * 60 * 1000);
  assert.equal(takeWaiting("shirt"), null);
  mock.timers.reset();
});

test("ignores damaged storage", () => {
  for (const text of ["", "null", "7", "{", "{}"]) {
    saved.set("add-after-login", text);
    assert.equal(takeWaiting("shirt"), null, text);
  }
});
