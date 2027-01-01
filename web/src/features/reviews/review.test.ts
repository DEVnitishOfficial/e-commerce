import assert from "node:assert/strict";
import { test } from "node:test";
import type { Review } from "@/lib/api/types";
import { countText, joinPages } from "./review.ts";
import { reviewSchema } from "./schema.ts";

const page = (...ids: string[]) => ({
  content: ids.map((_id) => ({ _id }) as Review),
  currentPage: 1,
  totalPages: 1,
  totalItems: ids.length,
});

test("shows a review once when a new one has moved it to the next page", () => {
  const joined = joinPages([page("c", "b"), page("b", "a")]);
  assert.deepEqual(
    joined.map(({ _id }) => _id),
    ["c", "b", "a"],
  );
});

test("counts one and many", () => {
  assert.equal(countText(1, "rating"), "1 rating");
  assert.equal(countText(12, "rating"), "12 ratings");
});

test("needs stars, and accepts an empty text", () => {
  assert.deepEqual(reviewSchema.parse({ rating: 4, review: "  " }), { rating: 4, review: null });
  assert.equal(reviewSchema.parse({ rating: 4, review: " Soft " }).review, "Soft");
  const missing = reviewSchema.safeParse({ rating: undefined, review: "" });
  assert.equal(missing.error?.issues[0]?.message, "Choose the number of stars");
  for (const review of ["ab", "x".repeat(2001)]) {
    assert.ok(!reviewSchema.safeParse({ rating: 4, review }).success);
  }
});
