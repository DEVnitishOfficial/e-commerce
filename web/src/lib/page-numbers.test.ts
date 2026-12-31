import assert from "node:assert/strict";
import { test } from "node:test";
import { pageNumbers } from "./page-numbers.ts";

test("shortens a long list of pages", () => {
  const show = (current: number, total: number) =>
    pageNumbers(current, total)
      .map((page) => (page === "gap" ? "…" : page))
      .join(" ");
  assert.equal(show(1, 1), "1");
  assert.equal(show(2, 4), "1 2 3 4");
  assert.equal(show(1, 9), "1 2 … 9");
  assert.equal(show(4, 9), "1 2 3 4 5 … 9");
  assert.equal(show(5, 9), "1 … 4 5 6 … 9");
  assert.equal(show(6, 9), "1 … 5 6 7 8 9");
});
