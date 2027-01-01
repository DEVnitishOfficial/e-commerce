import assert from "node:assert/strict";
import { test } from "node:test";
import { changeOf, readSpan, shortPrice, toBars, toTicks } from "./dashboard.ts";

const days = (count: number) =>
  Array.from({ length: count }, (_, index) => ({
    day: new Date(Date.UTC(2026, 11, 1 + index)).toISOString().slice(0, 10),
    sales: index,
    orders: 1,
  }));

test("an unknown time in the address becomes 30 days", () => {
  assert.equal(readSpan("7").days, 7);
  for (const value of [null, "", "8", "x"]) assert.equal(readSpan(value).days, 30);
});

test("many days are put together as weeks, and nothing is lost", () => {
  assert.equal(toBars(days(30)).length, 30);
  assert.equal(toBars(days(30))[0]?.label, "1 Dec");
  const weeks = toBars(days(91));
  assert.equal(weeks.length, 13);
  assert.equal(weeks[0]?.label, "1 Dec to 7 Dec");
  assert.equal(
    weeks.reduce((total, { sales }) => total + sales, 0),
    (90 * 91) / 2,
  );
});

test("the lines of the chart are round numbers, and the last one is never below a bar", () => {
  assert.deepEqual(toTicks(0), [0, 1]);
  assert.deepEqual(toTicks(4399), [0, 2000, 4000, 6000]);
  assert.deepEqual(toTicks(100_000), [0, 50_000, 100_000]);
  for (const highest of [1, 3, 7, 999, 1001, 48_123, 9_999_999]) {
    const ticks = toTicks(highest);
    assert.ok((ticks.at(-1) ?? 0) >= highest && ticks.length <= 5, `${highest}: ${ticks}`);
  }
});

test("prices beside the chart are short, in lakhs and crores", () => {
  assert.equal(shortPrice(0, 20_000), "₹0");
  assert.equal(shortPrice(2000, 8000), "₹2,000");
  assert.equal(shortPrice(5000, 20_000), "₹5K");
  assert.equal(shortPrice(15_000, 20_000), "₹15K");
  assert.equal(shortPrice(150_000, 200_000), "₹1.5L");
  assert.equal(shortPrice(20_000_000, 20_000_000), "₹2Cr");
});

test("a change is a percentage, but not when there was nothing before", () => {
  assert.deepEqual(changeOf(150, 100), { direction: "up", text: "50% more" });
  assert.deepEqual(changeOf(0, 100), { direction: "down", text: "100% less" });
  assert.equal(changeOf(1001, 1000)?.direction, "same");
  assert.equal(changeOf(5, 0), null);
});
