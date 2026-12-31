import assert from "node:assert/strict";
import { test } from "node:test";
import { wholeNumber } from "./whole-number.ts";

test("accepts only whole numbers in the range", () => {
  assert.equal(wholeNumber("1", 1, 100_000), 1);
  assert.equal(wholeNumber("100000", 1, 100_000), 100_000);
  for (const wrong of ["100001", "0", "-1", "1.5", "Infinity", "1e309", "two", "", " ", null]) {
    assert.equal(wholeNumber(wrong, 1, 100_000), undefined, String(wrong));
  }
});
