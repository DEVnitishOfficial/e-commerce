import assert from "node:assert/strict";
import { test } from "node:test";
import { applyChanges } from "./wishlist.ts";

test("shows waiting changes at once, and the last one counts", () => {
  const change = (productId: string, isSaved: boolean) => ({ productId, isSaved });
  assert.deepEqual([...applyChanges(["a", "b"], [])], ["a", "b"]);
  assert.deepEqual(
    [...applyChanges(["a", "b"], [change("c", true), change("a", false)])],
    ["b", "c"],
  );
  assert.deepEqual([...applyChanges([], [change("a", true), change("a", false)])], []);
});
