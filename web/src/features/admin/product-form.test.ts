import assert from "node:assert/strict";
import { test } from "node:test";
import type { ShopProduct } from "@/lib/api/types";
import {
  emptyProduct,
  NEW_CATEGORY,
  productSchema,
  readNumber,
  toChanges,
  toForm,
  toNewProduct,
  type ProductForm,
} from "./product-form.ts";
import { productBadge } from "./shop-product.ts";

const product: ShopProduct = {
  _id: "1",
  title: "Linen shirt",
  description: "Light and airy",
  brand: "Taana",
  color: "Light Blue",
  imageUrl: "https://example.com/a.jpg",
  images: ["https://example.com/b.jpg"],
  price: 1500,
  discountedPrice: 1200,
  discountPercent: 20,
  sizes: [
    { name: "S", quantity: 0 },
    { name: "M", quantity: 12 },
  ],
  quantity: 12,
  category: { _id: "2", path: "men/clothing/shirts", name: "Shirts" },
  averageRating: 0,
  ratingCount: 0,
  createdAt: "2026-12-31T00:00:00Z",
  hiddenAt: null,
};
const before = toForm(product);
const change = (changes: Partial<ProductForm>) => {
  const now = { ...before, ...changes };
  return toChanges(before, now, productSchema.parse(now));
};
const mistakes = (changes: Partial<ProductForm>) =>
  (productSchema.safeParse({ ...before, ...changes }).error?.issues ?? []).map(({ path }) =>
    path.join("."),
  );

test("reads numbers with and without commas, and nothing else", () => {
  for (const [text, number] of [
    ["1499", 1499],
    ["1,499", 1499],
    ["1,50,000", 150000],
    [" 7 ", 7],
    ["0", 0],
  ] as const) {
    assert.equal(readNumber(text), number, text);
  }
  for (const text of ["", "12.5", "-1", "1e3", "Rs 5", "1 000"]) {
    assert.equal(readNumber(text), undefined, text);
  }
});

test("sends nothing when nothing changed, and otherwise only the change", () => {
  assert.equal(change({}), undefined);
  assert.deepEqual(change({ title: "Cotton shirt" }), { title: "Cotton shirt" });
  assert.deepEqual(change({ photos: [{ url: "https://example.com/b.jpg" }] }), {
    imageUrl: "https://example.com/b.jpg",
    images: [],
  });
});

test("an empty sale price ends the discount", () => {
  assert.deepEqual(change({ salePrice: "" }), { price: 1500, discountedPrice: 1500 });
  assert.equal(toForm({ ...product, discountedPrice: 1500 }).salePrice, "");
});

test("new stock comes with the stock the admin saw", () => {
  const sizes = [
    { name: "S", quantity: "5" },
    { name: "M", quantity: "12" },
  ];
  assert.deepEqual(change({ sizes }), {
    sizes: [
      { name: "S", quantity: 5 },
      { name: "M", quantity: 12 },
    ],
    expectedSizes: product.sizes,
  });
});

test("a category is sent as names, whether it is new or not", () => {
  assert.deepEqual(change({ category: "men/clothing/jeans" }), {
    category: ["men", "clothing", "jeans"],
  });
  const fresh = { category: NEW_CATEGORY, department: "Men", group: "Clothing", type: "Vests" };
  assert.deepEqual(change(fresh), { category: ["Men", "Clothing", "Vests"] });
  assert.deepEqual(mistakes({ category: NEW_CATEGORY }), ["department", "group", "type"]);
});

test("finds mistakes and names the input", () => {
  assert.deepEqual(mistakes({}), []);
  assert.deepEqual(mistakes({ price: "12.50" }), ["price"]);
  assert.deepEqual(mistakes({ price: "0" }), ["price"]);
  assert.deepEqual(mistakes({ salePrice: "1501" }), ["salePrice"]);
  assert.deepEqual(mistakes({ photos: [{ url: "http://example.com/a.jpg" }] }), ["photos.0.url"]);
  const twice = [
    { name: "M", quantity: "1" },
    { name: " m ", quantity: "" },
  ];
  assert.deepEqual(mistakes({ sizes: twice }), ["sizes.1.quantity", "sizes.1.name"]);
  assert.deepEqual(mistakes({ sizes: twice.map(({ name }) => ({ name, quantity: "1" })) }), [
    "sizes.1.name",
  ]);
  assert.ok(!productSchema.safeParse(emptyProduct).success);
});

test("a new product has everything the API needs", () => {
  assert.deepEqual(toNewProduct(productSchema.parse(before)), {
    title: "Linen shirt",
    description: "Light and airy",
    brand: "Taana",
    color: "Light Blue",
    category: ["men", "clothing", "shirts"],
    price: 1500,
    discountedPrice: 1200,
    imageUrl: "https://example.com/a.jpg",
    images: ["https://example.com/b.jpg"],
    sizes: product.sizes,
  });
});

test("the badge shows the most important thing", () => {
  const label = (changes: Partial<ShopProduct>) => productBadge({ ...product, ...changes }).label;
  assert.equal(label({}), "Low stock");
  assert.equal(label({ sizes: [{ name: "M", quantity: 12 }] }), "On sale");
  assert.equal(label({ quantity: 0 }), "Sold out");
  assert.equal(label({ quantity: 0, hiddenAt: "2026-12-31T00:00:00Z" }), "Hidden");
});

test("answers at once for a very long text", () => {
  const start = performance.now();
  assert.equal(readNumber(`${"1".repeat(5000)}x`), undefined);
  assert.ok(performance.now() - start < 200);
});

test("names of a new category that was not chosen are ignored", () => {
  const typed = { department: "x".repeat(51), group: "Other", type: "Other" };
  assert.deepEqual(mistakes(typed), []);
  assert.equal(change(typed), undefined);
  assert.deepEqual(change({ ...typed, title: "Linen shirts" }), { title: "Linen shirts" });
  assert.deepEqual(mistakes({ ...typed, category: NEW_CATEGORY }), ["department"]);
});
