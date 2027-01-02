import mongoose from "mongoose";
import { callRazorpay, toPaise } from "../config/razorpay.ts";
import Order from "../models/order.model.ts";
import Return, { type ReturnDocument } from "../models/return.model.ts";
import errorMessage from "../utils/errorMessage.ts";
import type { Id } from "../utils/types.ts";
import { queueEmail } from "./email.service.ts";

// Sends money back for a return of an order that was paid online. Cancelled orders are handled in
// payment.service.ts: there, everything that was paid goes back.

// When a try fails, or the refund is not finished yet, it is looked at again after this time.
const NEXT_CHECK_MS = 5 * 60 * 1000;
const CHECKS_PER_ROUND = 50;

// The parts of Razorpay's answer that we read.
type GatewayRefund = { id: string; receipt: string | null; status: "pending" | "processed" | "failed" };

const PAGE_SIZE = 100;

// Every refund of this payment. Razorpay gives at most 100 at a time.
const listRefunds = async (path: string) => {
  const all: GatewayRefund[] = [];
  for (;;) {
    const page = await callRazorpay<{ items: GatewayRefund[] }>(
      "GET",
      `${path}?count=${PAGE_SIZE}&skip=${all.length}`
    );
    all.push(...page.items);
    if (page.items.length < PAGE_SIZE) return all;
  }
};

// Safe to run any number of times. Razorpay keeps the number of the return as the "receipt", and refuses a second
// refund with the same one. So when an answer was lost, the refund is found again and not sent twice.
const sendRefund = async ({ _id, user, order: orderId, returnNumber, refund }: ReturnDocument) => {
  const order = await Order.findById(orderId).select("payment");
  const paymentId = order?.payment?.paymentId;
  if (!paymentId || !refund) throw new Error("There is no payment to refund");

  const path = `/payments/${paymentId}/refund`;
  const tries = (await listRefunds(`${path}s`)).filter(
    ({ receipt }) => receipt === returnNumber || receipt?.startsWith(`${returnNumber}-`)
  );
  const sent =
    tries.find(({ status }) => status !== "failed") ??
    (await callRazorpay<GatewayRefund>("POST", path, {
      amount: toPaise(refund.amount),
      speed: "normal",
      // A failed one has used up its receipt.
      receipt: tries.length ? `${returnNumber}-${tries.length + 1}` : returnNumber,
    }));
  if (sent.status !== "processed") return;

  const at = new Date();
  await mongoose.connection.transaction(async (session) => {
    const { modifiedCount } = await Return.updateOne(
      { _id, status: "RECEIVED" },
      {
        status: "COMPLETED",
        "refund.reference": sent.id,
        "refund.refundedAt": at,
        "refund.checkAt": null,
        $push: { statusHistory: { status: "COMPLETED", at } },
      },
      { session }
    );
    if (modifiedCount) await queueEmail("RETURN_REFUNDED", { user, orderReturn: _id }, session);
  });
};

// Runs every minute, and finishes the refunds of returns that the shop has received.
const checkDueRefunds = async () => {
  const due = await Return.find({ "refund.checkAt": { $lte: new Date(), $type: "date" } })
    .sort({ "refund.checkAt": 1 })
    .limit(CHECKS_PER_ROUND);
  for (const { _id, refund } of due) {
    // Only one server gets each return, and one that fails comes back later.
    const found = await Return.findOneAndUpdate(
      { _id, "refund.checkAt": refund?.checkAt },
      { "refund.checkAt": new Date(Date.now() + NEXT_CHECK_MS) },
      { returnDocument: "after" }
    );
    if (!found) continue;
    await sendRefund(found).catch((error) =>
      console.error(`The refund of ${found.returnNumber} could not be sent:`, errorMessage(error))
    );
  }
};

/** Razorpay has news about a refund of this order. */
const checkRefundsOf = async (orderId: Id) => {
  const open = await Return.find({ order: orderId, status: "RECEIVED", "refund.method": "ONLINE" });
  for (const found of open) await sendRefund(found);
};

export { checkDueRefunds, checkRefundsOf };
