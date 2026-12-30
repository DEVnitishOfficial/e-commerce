import assert from "node:assert/strict";
import { test } from "node:test";
import { routes, type ProductQuery } from "../../lib/routes.ts";
import {
  activeFilters,
  changeFilters,
  findTrail,
  listTitle,
  noFilters,
  pageNumbers,
  parseFilters,
  toggle,
} from "./filters.ts";
import type { Category } from "./types.ts";

const set = (filters: ProductQuery) =>
  Object.fromEntries(Object.entries(filters).filter(([, value]) => value !== undefined));
const parse = (address: string) => {
  const params: Record<string, string | string[]> = {};
  const query = new URL(address, "http://x").searchParams;
  for (const key of query.keys()) {
    const values = query.getAll(key);
    params[key] = values.length > 1 ? values : (values[0] ?? "");
  }
  return set(parseFilters(params));
};

test("an address made from filters gives the same filters back", () => {
  const filters: ProductQuery = {
    query: "silk & zari",
    category: "women/ethnic-wear",
    color: ["red", "blue"],
    size: ["M", "ONE SIZE"],
    minPrice: 500,
    maxPrice: 20000,
    minDiscount: 10,
    stock: "in_stock",
    sort: "price_low",
    page: 3,
  };
  const address = routes.products(filters);
  assert.ok(address.includes("category=women/ethnic-wear&color=red,blue"), address);
  assert.deepEqual(parse(address), filters);
  assert.equal(routes.products({ page: 1, color: undefined }), "/products");
});

test("ignores empty and wrong values instead of failing", () => {
  assert.deepEqual(parse("/products?category=&query=silk"), { query: "silk" });
  const wrong =
    "query=a&category=.*&color=,&size=&minPrice=abc&maxPrice=-5&minDiscount=101&stock=no&sort=random&page=0";
  assert.deepEqual(parse(`/products?${wrong}`), {});
  assert.deepEqual(parse("/products?sort=newest&sort=discount&page=1.5"), { sort: "newest" });
  assert.deepEqual(parse("/products?color=Red&color=red,Blue"), { color: ["red", "blue"] });
  assert.ok((parseFilters({ color: "x,".repeat(50) + "y".repeat(300) }).color ?? []).length === 1);
  assert.ok((parseFilters({ query: "a".repeat(500) }).query ?? "").length === 100);
});

test("puts prices that were entered the wrong way round in order", () => {
  assert.deepEqual(parse("/products?minPrice=900&maxPrice=100"), { minPrice: 100, maxPrice: 900 });
});

test("a change goes back to page 1 and keeps the rest", () => {
  const next = changeFilters({ category: "men", page: 4, size: ["M"] }, { stock: "in_stock" });
  assert.deepEqual(set(next), { category: "men", size: ["M"], stock: "in_stock" });
  assert.deepEqual(toggle(["red"], "blue"), ["red", "blue"]);
  assert.equal(toggle(["red"], "red"), undefined);
});

test("every filter has a label that removes only itself", () => {
  const filters: ProductQuery = {
    category: "men",
    color: ["red", "blue"],
    size: ["M"],
    minPrice: 500,
    minDiscount: 20,
    stock: "in_stock",
  };
  const labels = activeFilters(filters);
  assert.deepEqual(
    labels.map(({ label }) => label),
    ["Red", "Blue", "Size M", "From ₹500", "20% off or more", "In stock"],
  );
  assert.deepEqual(set(changeFilters(filters, labels[0]?.remove ?? {})), {
    ...filters,
    color: ["blue"],
  });
  assert.deepEqual(activeFilters(changeFilters(filters, noFilters)), []);
  const none = labels.reduce((current, _, index) => {
    const next = activeFilters(current)[0];
    assert.ok(next, `label ${index}`);
    return changeFilters(current, next.remove);
  }, filters);
  assert.deepEqual(set(none), { category: "men" });
});

test("finds the way to a category", () => {
  const node = (name: string, path: string, children: Category[] = []): Category => ({
    _id: path,
    name,
    path,
    children,
  });
  const tree = [
    node("Men", "men", [node("Clothing", "men/clothing", [node("Shirts", "men/clothing/shirts")])]),
    node("Mens", "mens"),
  ];
  const names = (path?: string) => findTrail(tree, path).map(({ name }) => name);
  assert.deepEqual(names("men/clothing/shirts"), ["Men", "Clothing", "Shirts"]);
  assert.deepEqual(names("mens"), ["Mens"]);
  assert.deepEqual(names("men/nothing"), []);
  assert.deepEqual(names(), []);
  assert.equal(listTitle({ category: "men" }, findTrail(tree, "men")), "Men");
  assert.equal(listTitle({ maxPrice: 2500 }, []), "Under ₹2,500");
});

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
