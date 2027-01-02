import assert from "node:assert/strict";
import { test } from "node:test";
import { safeNextPage } from "./next-page.ts";
import { routes } from "./routes.ts";

test("returns to pages of this shop", () => {
  for (const page of [
    "/",
    "/account",
    "/products?category=women/clothing&page=2",
    "/products/1#reviews",
  ]) {
    assert.equal(safeNextPage(page), page);
    const address = new URL(routes.login(page), "http://x");
    assert.equal(safeNextPage(address.searchParams.get("next") ?? undefined), page);
  }
});

test("never leaves the shop, and never returns to the login page itself", () => {
  const dangerous = [
    undefined,
    "",
    ["/account", "/x"],
    "https://evil.com",
    "//evil.com",
    "/\\evil.com",
    "/\t/evil.com",
    "\\\\evil.com",
    "/.//evil.com",
    "/a/..//evil.com",
    "javascript:alert(1)",
    "account",
    "/login?next=/account",
    "/signup",
    "/forgot-password",
    "/reset-password#token=x",
  ];
  for (const next of dangerous) assert.equal(safeNextPage(next), "/", JSON.stringify(next));
});
