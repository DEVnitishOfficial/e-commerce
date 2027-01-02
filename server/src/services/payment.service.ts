import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import mongoose from "mongoose";
import env from "../config/env.ts";
import { callRazorpay, toPaise } from "../config/razorpay.ts";
import Order, { type OrderDocument } from "../models/order.model.ts";
import AppError from "../utils/AppError.ts";
import errorMessage from "../utils/errorMessage.ts";
import type { Id } from "../utils/types.ts";
import type { PaymentProof } from "../validation/payment.schema.ts";
import { queueEmail } from "./email.service.ts";
import { checkRefundsOf } from "./refund.service.ts";
import { releaseUnpaidOrder, statusEntry, toPublicOrder } from "./order.service.ts";

// How a payment works:
// 1. An online order starts as PENDING. Its stock is reserved for a few minutes.
// 2. The customer pays in Razorpay's window. Razorpay only holds the money ("authorized").
// 3. We ask Razorpay about the payment and take the money ("captured") only while the order is still PENDING.
//    A payment that is never captured goes back to the customer by itself.
// The browser and the webhook only say "look now". What counts is always Razorpay's own answer.

const CURRENCY = "INR";
// How long Razorpay holds money that we have not taken. Longer than an order can stay PENDING.
const HOLD_MINUTES = 60;
// When a check fails, or a refund is not finished yet, it is looked at again after this time.
const NEXT_CHECK_MS = 5 * 60 * 1000;
const CHECKS_PER_ROUND = 50;

// The parts of Razorpay's answers that we read.
type GatewayPayment = {
  id: string;
  order_id: string;
  amount: number;
  currency: string;
  status: "created" | "authorized" | "captured" | "refunded" | "failed";
  method: string;
  amount_refunded: number;
};
type GatewayRefund = { status: "pending" | "processed" | "failed" };
type List<Item> = { items: Item[] };
type WebhookEvent = {
  payload?: {
    payment?: { entity?: { order_id?: string } };
    refund?: { entity?: { payment_id?: string } };
  };
};

const isSignedBy = (secret: string, text: string | Buffer, signature: string) => {
  const expected = createHmac("sha256", secret).update(text).digest();
  const given = Buffer.from(signature, "hex");
  return given.length === expected.length && timingSafeEqual(given, expected);
};

const reload = async (orderId: Id) => {
  const order = await Order.findById(orderId);
  if (!order) throw new AppError(404, "Order not found");
  return order;
};

// Saves that the order is paid. When the order was cancelled in the meantime, the money has to go back.
const recordPayment = async ({ _id }: OrderDocument, { id, method }: GatewayPayment) => {
  const payment = { "payment.paymentId": id, "payment.method": method, "payment.paidAt": new Date() };
  const placed = await mongoose.connection.transaction(async (session) => {
    const order = await Order.findOneAndUpdate(
      { _id, status: "PENDING" },
      {
        ...payment,
        status: "PLACED",
        paymentStatus: "PAID",
        "payment.checkAt": null,
        $push: { statusHistory: statusEntry("PLACED") },
      },
      { returnDocument: "after", session }
    );
    if (order) await queueEmail("ORDER_PLACED", { user: order.user, order: _id }, session);
    return order;
  });
  if (placed) return placed;

  const tooLate = await Order.findOneAndUpdate(
    { _id, status: "CANCELLED", paymentStatus: "CANCELLED" },
    { ...payment, paymentStatus: "REFUND_PENDING", "payment.checkAt": new Date() },
    { returnDocument: "after" }
  );
  // Neither: another request has already saved this payment.
  return tooLate ?? reload(_id);
};

const capture = async ({ id, amount, currency }: GatewayPayment) => {
  try {
    return await callRazorpay<GatewayPayment>("POST", `/payments/${id}/capture`, { amount, currency });
  } catch (error) {
    // Another request may have captured it a moment ago, or the answer was lost.
    const payment = await callRazorpay<GatewayPayment>("GET", `/payments/${id}`);
    if (payment.status !== "captured") throw error;
    return payment;
  }
};

// Asks Razorpay what was paid for this order, and saves it. Safe to run any number of times.
const settle = async (order: OrderDocument) => {
  const gatewayOrderId = order.payment?.gatewayOrderId;
  // The customer never opened the payment window.
  if (!gatewayOrderId) return order;
  const { items } = await callRazorpay<List<GatewayPayment>>("GET", `/orders/${gatewayOrderId}/payments`);
  const amount = toPaise(order.totalDiscountedPrice);
  const payments = items.filter(
    (payment) => payment.order_id === gatewayOrderId && payment.amount === amount && payment.currency === CURRENCY
  );

  let paid = payments.find(({ status }) => status === "captured");
  if (!paid && order.status === "PENDING") {
    const held = payments.find(({ status }) => status === "authorized");
    paid = held && (await capture(held));
  }
  return paid ? recordPayment(order, paid) : order;
};

const findOwnOnlineOrder = async (userId: Id, orderId: Id) => {
  const order = await Order.findOne({ _id: orderId, user: userId });
  if (!order) throw new AppError(404, "Order not found");
  if (order.paymentMethod !== "ONLINE") throw new AppError(409, "This order is paid in cash on delivery");
  return order;
};

const createGatewayOrder = async (order: OrderDocument) => {
  const { id } = await callRazorpay<{ id: string }>("POST", "/orders", {
    amount: toPaise(order.totalDiscountedPrice),
    currency: CURRENCY,
    // Razorpay refuses a receipt it has seen before, and an earlier try may have reached it.
    receipt: `${order.orderNumber}-${randomBytes(4).toString("hex")}`,
    payment: { capture: "manual", capture_options: { manual_expiry_period: HOLD_MINUTES, refund_speed: "normal" } },
  });
  // Two tabs can ask at once. Both must get the same one, or the customer could pay twice.
  await Order.updateOne({ _id: order._id, "payment.gatewayOrderId": null }, { "payment.gatewayOrderId": id });
  return reload(order._id);
};

const timeLeftMs = ({ payment }: OrderDocument) => (payment?.expiresAt?.getTime() ?? 0) - Date.now();

// Gives the website what it needs to open Razorpay's window. "checkout" is null when there is nothing to pay.
const startPayment = async (userId: Id, orderId: Id) => {
  let order = await findOwnOnlineOrder(userId, orderId);
  // The customer may have paid without us knowing, for example when their connection broke.
  if (order.status === "PENDING") order = await settle(order);
  if (order.status === "PENDING" && timeLeftMs(order) > 0 && !order.payment?.gatewayOrderId) {
    order = await createGatewayOrder(order);
  }

  const { RAZORPAY_KEY_ID: keyId } = env;
  const gatewayOrderId = order.payment?.gatewayOrderId;
  const secondsLeft = Math.floor(timeLeftMs(order) / 1000);
  if (order.status !== "PENDING") return { order: toPublicOrder(order), checkout: null };
  if (!gatewayOrderId || secondsLeft <= 0) {
    throw new AppError(409, "The time to pay for this order is over. Please order again");
  }
  if (!keyId) throw new AppError(503, "Online payment is not available");
  return {
    order: toPublicOrder(order),
    checkout: {
      keyId,
      gatewayOrderId,
      /** In paise, which is what Razorpay counts in. */
      amount: toPaise(order.totalDiscountedPrice),
      currency: CURRENCY,
      secondsLeft,
    },
  };
};

// The signature proves that Razorpay confirmed this payment for this order. The id of Razorpay's order comes
// from our database, so a payment for a cheaper order cannot be used here.
const verifyPayment = async (userId: Id, { orderId, paymentId, signature }: PaymentProof) => {
  const order = await findOwnOnlineOrder(userId, orderId);
  const gatewayOrderId = order.payment?.gatewayOrderId;
  if (!gatewayOrderId || !isSignedBy(env.RAZORPAY_SECRET ?? "", `${gatewayOrderId}|${paymentId}`, signature)) {
    throw new AppError(400, "This payment does not belong to this order");
  }
  return toPublicOrder(order.status === "PENDING" ? await settle(order) : order);
};

// Sends back everything that was paid. Razorpay never refunds more than the payment, so trying again is safe.
const refund = async (order: OrderDocument) => {
  const paymentId = order.payment?.paymentId;
  if (!paymentId) throw new Error("There is no payment to refund");
  const payment = await callRazorpay<GatewayPayment>("GET", `/payments/${paymentId}`);
  const amount = payment.amount - payment.amount_refunded;
  const refunds = amount
    ? [await callRazorpay<GatewayRefund>("POST", `/payments/${paymentId}/refund`, { amount, speed: "normal" })]
    : (await callRazorpay<List<GatewayRefund>>("GET", `/payments/${paymentId}/refunds`)).items.filter(
        ({ status }) => status !== "failed"
      );
  if (!refunds.length || refunds.some(({ status }) => status !== "processed")) return;
  await mongoose.connection.transaction(async (session) => {
    const { modifiedCount } = await Order.updateOne(
      { _id: order._id, paymentStatus: "REFUND_PENDING" },
      { paymentStatus: "REFUNDED", "payment.refundedAt": new Date(), "payment.checkAt": null },
      { session }
    );
    if (modifiedCount) await queueEmail("ORDER_REFUNDED", { user: order.user, order: order._id }, session);
  });
};

const checkOrder = async (order: OrderDocument) => {
  if (order.paymentStatus === "REFUND_PENDING") return refund(order);

  const { status } = await settle(order);
  if (status === "PENDING") return releaseUnpaidOrder(order._id);
  // A last look at a cancelled order, in case it was paid at the same moment. Nothing was found.
  return Order.updateOne({ _id: order._id, paymentStatus: "CANCELLED" }, { "payment.checkAt": null });
};

// The indexes on these fields only hold orders that have them. MongoDB uses such an index only when the query
// says so too, with $type.
const isText = (value: string) => ({ $eq: value, $type: "string" as const });

// Runs every minute. It finishes what no browser finished: unpaid orders, late payments and refunds.
const checkDuePayments = async () => {
  const due = await Order.find({ "payment.checkAt": { $lte: new Date(), $type: "date" } })
    .sort({ "payment.checkAt": 1 })
    .limit(CHECKS_PER_ROUND);
  for (const { _id, payment } of due) {
    // Only one server gets each order, and one that fails comes back later.
    const order = await Order.findOneAndUpdate(
      { _id, "payment.checkAt": payment?.checkAt },
      { "payment.checkAt": new Date(Date.now() + NEXT_CHECK_MS) },
      { returnDocument: "after" }
    );
    if (!order) continue;
    await checkOrder(order).catch((error) =>
      console.error(`The payment of ${order.orderNumber} could not be checked:`, errorMessage(error))
    );
  }
};

// "body" is exactly what was sent, because the signature belongs to those bytes.
const handleWebhook = async (body: unknown, signature: string) => {
  if (!env.RAZORPAY_WEBHOOK_SECRET) throw new AppError(503, "The payment webhook is not set up");
  if (!Buffer.isBuffer(body) || !isSignedBy(env.RAZORPAY_WEBHOOK_SECRET, body, signature)) {
    throw new AppError(400, "The signature is not valid");
  }
  const { payload }: WebhookEvent = JSON.parse(body.toString());

  const refunded = payload?.refund?.entity?.payment_id;
  if (refunded) {
    const order = await Order.findOne({ "payment.paymentId": isText(refunded) });
    if (order?.paymentStatus === "REFUND_PENDING") await refund(order);
    else if (order) await checkRefundsOf(order._id);
    return;
  }
  const gatewayOrderId = payload?.payment?.entity?.order_id;
  if (!gatewayOrderId) return;
  const order = await Order.findOne({
    "payment.gatewayOrderId": isText(gatewayOrderId),
    status: { $in: ["PENDING", "CANCELLED"] },
    paymentStatus: { $in: ["PENDING", "CANCELLED"] },
  });
  if (order) await settle(order);
};

export { startPayment, verifyPayment, checkDuePayments, handleWebhook };
