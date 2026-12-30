import assert from "node:assert/strict";
import { test } from "node:test";
import { placedText } from "./placed-text.ts";

type Input = Parameters<typeof placedText>[0];

const text = (
  status: Input["status"],
  paymentStatus: Input["paymentStatus"] = "PENDING",
  canCancel = false,
) => {
  const order = { status, paymentStatus, canCancel, totalDiscountedPrice: 1200 };
  const { title, lead, steps } = placedText(order, "Asha");
  return { title, lead, steps: steps.map((step) => step.title) };
};

test("a new order says what is due and what happens next", () => {
  assert.deepEqual(text("PLACED", "PENDING", true), {
    title: "Thank you, Asha",
    lead: "Your order is placed. You pay ₹1,200 when it arrives.",
    steps: ["We check your order", "We send it", "It arrives"],
  });
});

test("finished steps disappear", () => {
  assert.deepEqual(text("CONFIRMED", "PENDING", true).steps, ["We send it", "It arrives"]);
  assert.deepEqual(text("SHIPPED").steps, ["It arrives"]);
  assert.deepEqual(text("OUT_FOR_DELIVERY").steps, ["It arrives"]);
});

test("a delivered order is paid and finished", () => {
  assert.deepEqual(text("DELIVERED", "PAID"), {
    title: "Thank you, Asha",
    lead: "Your order was delivered. You paid ₹1,200.",
    steps: [],
  });
});

test("a cancelled order promises no delivery and asks for no money", () => {
  assert.deepEqual(text("CANCELLED", "CANCELLED"), {
    title: "This order was cancelled",
    lead: "It will not be delivered. You have nothing to pay.",
    steps: [],
  });
});
