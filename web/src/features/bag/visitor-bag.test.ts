import assert from "node:assert/strict";
import { test } from "node:test";
import {
  addToList,
  changeVisitorItems,
  parseItems,
  problemWith,
  problemWithLength,
  setInList,
  visitorItemId,
  visitorItems,
  withoutSent,
  type VisitorItem,
} from "./visitor-bag.ts";

const SHIRT = "a".repeat(24);
const SHOES = "b".repeat(24);
const item = (change: Partial<VisitorItem> = {}): VisitorItem => ({
  productId: SHIRT,
  size: "M",
  quantity: 1,
  ...change,
});

const stored = (change: Partial<VisitorItem> = {}) => item({ key: "1".repeat(32), ...change });

test("adds to the same size, and keeps other sizes apart", () => {
  const list = [item({ quantity: 2, seenPrice: 500 }), item({ size: "L" })];
  assert.deepEqual(addToList(item())(list), [item({ quantity: 3 }), item({ size: "L" })]);
  assert.deepEqual(addToList(item({ size: "S" }))(list).at(-1), item({ size: "S" }));
});

test("changes and removes one item", () => {
  const list = [item({ seenPrice: 500 }), item({ productId: SHOES })];
  const id = visitorItemId(item());
  assert.deepEqual(setInList(id, 4)(list), [item({ quantity: 4 }), item({ productId: SHOES })]);
  assert.deepEqual(setInList(id, 0)(list), [item({ productId: SHOES })]);
  assert.deepEqual(setInList("gone", 2)(list), list);
});

test("after joining, only what was chosen in the meantime stays", () => {
  const shoes = stored({ productId: SHOES });
  const now = [stored({ key: "2".repeat(32) }), shoes, stored({ size: "L", key: "3".repeat(32) })];
  assert.deepEqual(withoutSent([stored(), shoes])(now), [now[0], now[2]]);
});

test("reads only whole items from storage, and each of them once", () => {
  for (const text of [null, "", "{", "7", "null", "{}"]) assert.deepEqual(parseItems(text), []);
  const bad = [
    null,
    "x",
    item(),
    { ...stored(), key: "x" },
    { ...stored(), productId: "x" },
    { ...stored(), productId: [SHIRT] },
    { ...stored(), size: " " },
    { ...stored(), size: 7 },
    { ...stored(), quantity: 0 },
    { ...stored(), quantity: 11 },
    { ...stored(), quantity: "2" },
    { ...stored(), seenPrice: -1 },
    { ...stored(), seenPrice: 1e9 + 1 },
  ];
  const text = JSON.stringify([...bad, stored(), stored({ quantity: 3 })]);
  assert.deepEqual(parseItems(text), [stored({ quantity: 3 })]);
  const many = Array.from({ length: 60 }, (_, index) => stored({ size: `S${index}` }));
  assert.equal(parseItems(JSON.stringify(many)).length, 50);
});

test("says why an item cannot be chosen", () => {
  const at = (
    issue: Parameters<typeof problemWith>[0]["issue"],
    quantity = 1,
    maxQuantity = 10,
  ) => ({
    issue,
    quantity,
    maxQuantity,
  });
  assert.equal(problemWith(at(null, 10)), undefined);
  assert.match(problemWith(at("UNAVAILABLE", 1, 0)) ?? "", /no longer available/);
  assert.match(problemWith(at("OUT_OF_STOCK", 1, 0)) ?? "", /out of stock/);
  assert.match(problemWith(at(null, 11)) ?? "", /up to 10/);
  assert.equal(problemWith(at("NOT_ENOUGH_STOCK", 4, 3)), "Only 3 left in stock");
  assert.match(problemWith(at("NOT_ENOUGH_STOCK", 4, 3), 2) ?? "", /already have 2 in your bag/);
  assert.equal(problemWithLength(Array<VisitorItem>(50).fill(item())), undefined);
  assert.match(problemWithLength(Array<VisitorItem>(51).fill(item())) ?? "", /up to 50/);
});

test("keeps the list in storage, follows other tabs, and works without storage", () => {
  const saved = new Map<string, string>();
  let isBlocked = false;
  const access = <T>(work: () => T) => {
    if (isBlocked) throw new Error("blocked");
    return work();
  };
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: {
      getItem: (key: string) => access(() => saved.get(key) ?? null),
      setItem: (key: string, value: string) => access(() => saved.set(key, value)),
      removeItem: (key: string) => access(() => saved.delete(key)),
    },
  });
  changeVisitorItems(() => [stored()]);
  assert.deepEqual(parseItems(saved.get("visitor-bag") ?? null), [stored()]);
  assert.equal(visitorItems(), visitorItems(), "the same object while nothing changes");

  saved.set("visitor-bag", JSON.stringify([stored({ quantity: 5 })]));
  assert.equal(visitorItems()[0]?.quantity, 5);
  changeVisitorItems(() => []);
  assert.equal(saved.size, 0);

  isBlocked = true;
  changeVisitorItems(addToList(item()));
  assert.deepEqual(visitorItems(), [item()]);
});
