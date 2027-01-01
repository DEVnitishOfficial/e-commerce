import assert from "node:assert/strict";
import { test } from "node:test";
import type { Order } from "@/lib/api/types";
import { cancelText, paymentText } from "./payment-text.ts";

type Input = Parameters<typeof paymentText>[0];

const online = (paymentStatus: Input["paymentStatus"], change: Partial<Order["payment"]> = {}) => ({
  status: "PLACED" as const,
  paymentMethod: "ONLINE" as const,
  paymentStatus,
  totalDiscountedPrice: 1200,
  payment: {
    payBy: "2027-01-01T09:05:00Z",
    method: null,
    paidAt: null,
    refundedAt: null,
    ...change,
  },
});
const cash = { ...online("PENDING"), paymentMethod: "COD" as const, payment: null };

test("cash is due at the door, and an online payment is not", () => {
  assert.match(paymentText(cash), /₹1,200 ready for the courier/);
  assert.equal(paymentText({ ...cash, paymentStatus: "PAID" }), "Paid in cash on delivery.");
  assert.equal(
    paymentText(online("PAID", { method: "upi", paidAt: "2027-01-01T09:00:00Z" })),
    "Paid online by UPI on 1 January 2027.",
  );
  // Razorpay can add a method that we do not know.
  assert.equal(paymentText(online("PAID", { method: "new" })), "Paid online.");
});

test("a refund says how much comes back, and when", () => {
  assert.match(paymentText(online("REFUND_PENDING")), /₹1,200 back/);
  assert.match(
    paymentText(online("REFUNDED", { refundedAt: "2027-01-02T09:00:00Z" })),
    /sent ₹1,200 back on 2 January 2027/,
  );
});

test("cancelling promises money back only when something was paid", () => {
  assert.match(
    cancelText({ ...online("PENDING"), status: "PENDING" }),
    /just paid, you get the money back/,
  );
  assert.match(cancelText(online("PAID")), /You get ₹1,200 back/);
  assert.match(cancelText(cash), /nothing to refund/);
});
