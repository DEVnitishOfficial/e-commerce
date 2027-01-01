import assert from "node:assert/strict";
import { test } from "node:test";
import type { Bag, BagItem } from "@/lib/api/types";
import { applyChanges, countItems } from "./bag.ts";

const item = (_id: string, change: Partial<BagItem> = {}): BagItem => ({
  _id,
  product: { _id: "p" },
  size: "M",
  quantity: 2,
  maxQuantity: 5,
  price: 2000,
  discountedPrice: 1200,
  previousPrice: null,
  issue: null,
  ...change,
});
const bagOf = (...items: BagItem[]): Bag => ({
  items,
  totalItems: 0,
  totalPrice: 0,
  totalDiscountedPrice: 0,
  discount: 0,
  coupon: null,
  canCheckout: false,
});

test("without changes, the API's answer is shown as it is", () => {
  const bag = bagOf(item("a"));
  assert.equal(applyChanges(bag, []), bag);
});

test("changes the quantity, the prices and the totals", () => {
  const bag = applyChanges(bagOf(item("a"), item("b")), [
    { itemId: "a", quantity: 5 },
    { itemId: "a", quantity: 3 },
  ]);
  assert.deepEqual(
    bag.items.map(({ quantity, price, discountedPrice }) => [quantity, price, discountedPrice]),
    [
      [3, 3000, 1800],
      [2, 2000, 1200],
    ],
  );
  const { totalItems, totalPrice, totalDiscountedPrice, discount, canCheckout } = bag;
  assert.deepEqual(
    [totalItems, totalPrice, totalDiscountedPrice, discount, canCheckout],
    [5, 5000, 3000, 2000, true],
  );
});

test("a changed quantity changes what the coupon saves", () => {
  const offer = {
    code: "TEN",
    kind: "PERCENT" as const,
    value: 10,
    maxDiscount: 150,
    minTotal: 1200,
    endsOn: null,
    isFirstOrderOnly: false,
  };
  const withCoupon = (quantity: number, issue: NonNullable<Bag["coupon"]>["issue"] = null) => {
    const bag = { ...bagOf(item("a")), coupon: { code: "TEN", discount: 120, issue, offer } };
    const { coupon, discount, totalDiscountedPrice } = applyChanges(bag, [
      { itemId: "a", quantity },
    ]);
    return [coupon?.discount, coupon?.issue, discount, totalDiscountedPrice];
  };
  assert.deepEqual(withCoupon(1), [0, "MIN_TOTAL", 400, 600]);
  assert.deepEqual(withCoupon(2, "MIN_TOTAL"), [120, null, 800, 1080]);
  assert.deepEqual(withCoupon(3), [150, null, 1200, 1650], "never more than the highest discount");
  assert.deepEqual(withCoupon(3, "EXPIRED")[1], "EXPIRED", "more items do not help then");
});

test("removes items, and ignores changes to items that are already gone", () => {
  const changes = [
    { itemId: "a", quantity: 0 },
    { itemId: "gone", quantity: 4 },
  ];
  const bag = applyChanges(bagOf(item("a")), changes);
  assert.deepEqual(bag.items, []);
  assert.equal(bag.canCheckout, false);
});

test("a lower quantity solves a shortage, but nothing else", () => {
  const short = item("a", { quantity: 4, maxQuantity: 2, issue: "NOT_ENOUGH_STOCK" });
  const soldOut = item("b", { maxQuantity: 0, issue: "OUT_OF_STOCK" });
  const bag = applyChanges(bagOf(short, soldOut), [
    { itemId: "a", quantity: 2 },
    { itemId: "b", quantity: 1 },
  ]);
  assert.deepEqual(
    bag.items.map(({ issue }) => issue),
    [null, "OUT_OF_STOCK"],
  );
  assert.equal(bag.totalItems, 2, "sold-out items are not in the totals");
  assert.equal(bag.canCheckout, false);
  assert.equal(countItems(bag), 3, "but the header counts them");
  assert.equal(countItems(undefined), 0);
});
