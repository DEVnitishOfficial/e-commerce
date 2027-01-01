import assert from "node:assert/strict";
import { test } from "node:test";
import type { Offer } from "@/lib/api/types";
import { couponProblem, offerTerms, offerTitle } from "./offer-text.ts";

const offer = (change: Partial<Offer> = {}): Offer => ({
  code: "TEN",
  kind: "PERCENT",
  value: 10,
  maxDiscount: null,
  minTotal: 0,
  endsOn: null,
  isFirstOrderOnly: false,
  ...change,
});

test("says what an offer gives", () => {
  assert.equal(offerTitle(offer()), "10% off");
  assert.equal(offerTitle(offer({ maxDiscount: 1500 })), "10% off, up to ₹1,500");
  assert.equal(offerTitle(offer({ kind: "AMOUNT", value: 500 })), "₹500 off");
});

test("says when it can be used", () => {
  assert.equal(offerTerms(offer()), "On every order");
  assert.equal(offerTerms(offer({ isFirstOrderOnly: true })), "On your first order");
  assert.equal(
    offerTerms(offer({ minTotal: 4999, endsOn: "2027-01-31" })),
    "On orders of ₹4,999 or more, until 31 January 2027",
  );
  assert.equal(
    offerTerms(offer({ isFirstOrderOnly: true, minTotal: 999 })),
    "On your first order of ₹999 or more",
  );
});

test("says how much is missing", () => {
  const coupon = { code: "TEN", discount: 0, offer: offer({ minTotal: 2000 }) };
  assert.equal(
    couponProblem({ ...coupon, issue: "MIN_TOTAL" }, 1750),
    "Add items worth ₹250 more to use it.",
  );
  assert.equal(couponProblem({ ...coupon, issue: null }, 2000), null);
  assert.equal(
    couponProblem({ ...coupon, issue: "UNKNOWN", offer: null }, 1),
    "It is no longer available.",
  );
});
