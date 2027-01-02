import assert from "node:assert/strict";
import { test } from "node:test";
import { forgetViews, parseRecent, recentIds, rememberView, restoreViews } from "./recent-list.ts";

const saved = new Map<string, string>();
Object.defineProperty(globalThis, "localStorage", {
  configurable: true,
  value: {
    getItem: (key: string) => saved.get(key) ?? null,
    setItem: (key: string, value: string) => saved.set(key, value),
    removeItem: (key: string) => saved.delete(key),
  },
});

const id = (number: number) => number.toString(16).padStart(24, "0");

test("the last product comes first, and each is there once", () => {
  for (const number of [1, 2, 3, 1]) rememberView(id(number));
  assert.deepEqual(recentIds(), [id(1), id(3), id(2)]);
  for (let number = 10; number < 30; number++) rememberView(id(number));
  assert.equal(recentIds().length, 13);
  assert.equal(recentIds()[0], id(29));
});

test("forgets everything, and can undo that", () => {
  forgetViews();
  assert.equal(saved.size, 0);
  rememberView(id(2));
  restoreViews([id(1), id(2), id(3)]);
  assert.deepEqual(recentIds(), [id(2), id(1), id(3)]);
});

test("reads only ids from storage", () => {
  for (const text of [null, "", "{", "7", "null", "{}"]) assert.deepEqual(parseRecent(text), []);
  const text = JSON.stringify([
    null,
    7,
    "x",
    [id(1)],
    id(1),
    id(1).toUpperCase() + "A",
    id(2),
    id(1),
  ]);
  assert.deepEqual(parseRecent(text), [id(1), id(2)]);
});
