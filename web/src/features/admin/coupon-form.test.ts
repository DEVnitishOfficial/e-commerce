import assert from "node:assert/strict";
import { test } from "node:test";
import { couponSchema, emptyCoupon, previewOffer, type CouponForm } from "./coupon-form.ts";

const form = (change: Partial<CouponForm> = {}): CouponForm => ({
  ...emptyCoupon(),
  code: "diwali25",
  value: "25",
  startsOn: "2027-01-10",
  ...change,
});
const mistakes = (change: Partial<CouponForm>) =>
  couponSchema.safeParse(form(change)).error?.issues.map(({ path }) => path[0]) ?? [];

test("gives the API numbers, and null where there is no limit", () => {
  assert.deepEqual(
    couponSchema.parse(
      form({ maxDiscount: "1,500", maxUsesPerCustomer: "", endsOn: "2027-01-10" }),
    ),
    {
      code: "DIWALI25",
      kind: "PERCENT",
      value: 25,
      maxDiscount: 1500,
      minTotal: 0,
      startsOn: "2027-01-10",
      endsOn: "2027-01-10",
      maxUses: null,
      maxUsesPerCustomer: null,
      isFirstOrderOnly: false,
      isPublic: true,
      isActive: true,
    },
  );
});

test("finds mistakes beside their inputs", () => {
  assert.deepEqual(mistakes({ code: "A B" }), ["code"]);
  assert.deepEqual(mistakes({ value: "" }), ["value"]);
  assert.deepEqual(mistakes({ value: "91" }), ["value"]);
  assert.deepEqual(mistakes({ maxDiscount: "lots" }), ["maxDiscount"]);
  assert.deepEqual(mistakes({ kind: "AMOUNT", value: "500", minTotal: "500" }), ["minTotal"]);
  assert.deepEqual(mistakes({ endsOn: "2027-01-09" }), ["endsOn"]);
  assert.deepEqual(mistakes({ maxUses: "1.5" }), ["maxUses"]);
});

test("no smallest order can be written as 0", () => {
  assert.equal(couponSchema.parse(form({ minTotal: "0" })).minTotal, 0);
  assert.deepEqual(mistakes({ maxUses: "0" }), ["maxUses"]);
});

test("an amount has no highest discount, whatever its hidden input holds", () => {
  const checked = couponSchema.parse(
    form({ kind: "AMOUNT", value: "500", minTotal: "2000", maxDiscount: "lots" }),
  );
  assert.equal(checked.maxDiscount, null);
});

test("shows what customers will read while it is being typed", () => {
  assert.equal(previewOffer(form({ value: "" })), undefined);
  assert.equal(previewOffer(form({ code: "" }))?.code, "CODE");
});
