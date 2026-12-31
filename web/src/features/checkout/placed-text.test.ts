import assert from "node:assert/strict";
import { test } from "node:test";
import { placedText } from "./placed-text.ts";

type Input = Parameters<typeof placedText>[0];

const text = (
  status: Input["status"],
  paymentStatus: Input["paymentStatus"] = "PENDING",
  change: Partial<Input> = {},
) => {
  const order = {
    status,
    paymentStatus,
    totalDiscountedPrice: 1200,
    payment: null,
    cancellation: null,
    ...change,
  };
  const { title, lead, steps } = placedText(order, "Asha");
  return { title, lead, steps: steps.map((step) => step.title) };
};

test("a new order says what is due and what happens next", () => {
  assert.deepEqual(text("PLACED"), {
    title: "Thank you, Asha",
    lead: "Your order is placed. You pay ₹1,200 when it arrives.",
    steps: ["We check your order", "We send it", "It arrives"],
  });
});

test("finished steps disappear", () => {
  assert.deepEqual(text("CONFIRMED").steps, ["We send it", "It arrives"]);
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

test("an online order asks for the payment, and says when it is done", () => {
  const payment = { payBy: "2027-01-01T09:05:00Z", method: null, paidAt: null, refundedAt: null };
  assert.deepEqual(text("PENDING", "PENDING", { payment }), {
    title: "Finish your payment",
    lead: "Your items are reserved. Pay ₹1,200 before 2:35 pm to place this order.",
    steps: [],
  });
  assert.equal(text("PLACED", "PAID").lead, "Your order is placed. You paid ₹1,200.");
});

test("a cancelled online order says where the items or the money are", () => {
  const cancellation = { by: "SYSTEM" as const };
  assert.match(text("CANCELLED", "CANCELLED", { cancellation }).lead, /back in your bag/);
  assert.match(text("CANCELLED", "REFUND_PENDING").lead, /sending ₹1,200 back/);
  assert.match(text("CANCELLED", "REFUNDED").lead, /sent ₹1,200 back/);
});
