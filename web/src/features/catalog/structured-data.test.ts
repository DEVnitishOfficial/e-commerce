import assert from "node:assert/strict";
import { test } from "node:test";
import type { Product } from "@/lib/api/types";
import { productData } from "./structured-data.ts";

const product: Product = {
  _id: "1",
  title: "Shirt</script><script>alert(1)</script>",
  description: "Soft",
  brand: "Taana",
  color: "Blue",
  imageUrl: "https://example.com/a.jpg",
  images: ["https://example.com/b.jpg"],
  price: 1000,
  discountedPrice: 800,
  discountPercent: 20,
  sizes: [],
  quantity: 0,
  category: { _id: "c", path: "men", name: "Men" },
  averageRating: 0,
  ratingCount: 0,
  createdAt: "",
};

test("product text cannot break out of the script tag", () => {
  const text = productData(product, []);
  assert.ok(!text.includes("<"));
  assert.equal(JSON.parse(text)[0].name, product.title);
});

test("shows the price the customer pays, the stock, and a rating only when there is one", () => {
  const [data, steps] = JSON.parse(productData(product, [{ ...product.category, children: [] }]));
  assert.equal(data.offers.price, 800);
  assert.equal(data.offers.availability, "https://schema.org/OutOfStock");
  assert.equal(data.image.length, 2);
  assert.ok(!("aggregateRating" in data));
  assert.deepEqual(
    steps.itemListElement.map(({ name }: { name: string }) => name),
    ["Home", "Men", product.title],
  );
  const [rated] = JSON.parse(productData({ ...product, averageRating: 4.5, ratingCount: 2 }, []));
  assert.equal(rated.aggregateRating.ratingValue, 4.5);
});
