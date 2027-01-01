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

test("after joining, only what was added in the meantime stays", () => {
  const sent = [item(), item({ productId: SHOES })];
  const now = [item({ quantity: 2 }), item({ productId: SHOES }), item({ size: "L" })];
  assert.deepEqual(withoutSent(sent)(now), [item({ quantity: 2 }), item({ size: "L" })]);
});

test("reads only whole items from storage, and each of them once", () => {
  for (const text of [null, "", "{", "7", "null", "{}"]) assert.deepEqual(parseItems(text), []);
  const bad = [
    null,
    "x",
    { ...item(), productId: "x" },
    { ...item(), size: " " },
    { ...item(), size: 7 },
    { ...item(), quantity: 0 },
    { ...item(), quantity: 11 },
    { ...item(), quantity: "2" },
    { ...item(), seenPrice: -1 },
  ];
  const text = JSON.stringify([...bad, item(), item({ quantity: 3 })]);
  assert.deepEqual(parseItems(text), [item({ quantity: 3 })]);
  const many = Array.from({ length: 60 }, (_, index) => item({ size: `S${index}` }));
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
  changeVisitorItems(addToList(item()));
  assert.deepEqual(parseItems(saved.get("visitor-bag") ?? null), [item()]);
  assert.equal(visitorItems(), visitorItems(), "the same object while nothing changes");

  saved.set("visitor-bag", JSON.stringify([item({ quantity: 5 })]));
  assert.equal(visitorItems()[0]?.quantity, 5);
  changeVisitorItems(() => []);
  assert.equal(saved.size, 0);

  isBlocked = true;
  changeVisitorItems(addToList(item()));
  assert.deepEqual(visitorItems(), [item()]);
});
