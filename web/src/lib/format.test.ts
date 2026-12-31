import assert from "node:assert/strict";
import { test } from "node:test";
import { formatDate, formatDateTime, formatPrice } from "./format.ts";
import { routes } from "./routes.ts";

test("prices use Indian grouping and no decimals", () => {
  assert.equal(formatPrice(999), "₹999");
  assert.equal(formatPrice(125999), "₹1,25,999");
});

test("product links leave out filters that are not set", () => {
  assert.equal(routes.products(), "/products");
  assert.equal(routes.products({ category: undefined }), "/products");
  assert.equal(
    routes.products({ category: "women/clothing", sort: "discount" }),
    "/products?category=women/clothing&sort=discount",
  );
});

test("dates are written out, in Indian time", () => {
  assert.equal(formatDate("2026-12-30T20:00:00.000Z"), "31 December 2026");
  assert.equal(formatDateTime("2026-12-30T20:00:00.000Z"), "31 Dec 2026, 1:30 am");
});

test("order links leave out the first page and the group with all orders", () => {
  assert.equal(routes.orders(), "/account/orders");
  assert.equal(routes.orders("open", 2), "/account/orders?show=open&page=2");
});
