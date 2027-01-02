import assert from "node:assert/strict";
import { mock, test } from "node:test";
import { keepWaiting, takeWaiting } from "./waiting.ts";

const saved = new Map<string, string>();
Object.defineProperty(globalThis, "sessionStorage", {
  configurable: true,
  value: {
    getItem: (key: string) => saved.get(key) ?? null,
    setItem: (key: string, value: string) => saved.set(key, value),
    removeItem: (key: string) => saved.delete(key),
  },
});

test("says yes once, and only to the right product", () => {
  keepWaiting("shirt");
  assert.equal(takeWaiting("shoes"), false);
  assert.equal(takeWaiting("shirt"), true);
  assert.equal(takeWaiting("shirt"), false);
});

test("forgets it after half an hour", () => {
  mock.timers.enable({ apis: ["Date"] });
  keepWaiting("shirt");
  mock.timers.tick(31 * 60 * 1000);
  assert.equal(takeWaiting("shirt"), false);
  mock.timers.reset();
});

test("ignores damaged storage", () => {
  for (const text of ["", "null", "7", "{", "{}"]) {
    saved.set("save-after-login", text);
    assert.equal(takeWaiting("shirt"), false, text);
  }
});
