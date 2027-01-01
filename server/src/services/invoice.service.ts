import mongoose, { type ClientSession } from "mongoose";
import env from "../config/env.ts";
import { nextNumber } from "../models/counter.model.ts";
import Order from "../models/order.model.ts";
import { financialYear } from "../utils/day.ts";
import type { OrderStatus } from "../utils/orderStatus.ts";

const HAS_INVOICE: OrderStatus[] = ["CONFIRMED", "SHIPPED", "OUT_FOR_DELIVERY", "DELIVERED"];

// The first one of April 2026 to March 2027 is INV-2627-00001. The numbers must have no gaps, so this belongs into the
// transaction that saves the invoice. The seller is copied: moving the shop must not change old invoices.
const newInvoice = async (session: ClientSession) => {
  const issuedAt = new Date();
  const year = financialYear(issuedAt);
  const count = await nextNumber(`invoices-${year}`, session);
  return {
    number: `INV-${year}-${String(count).padStart(5, "0")}`,
    issuedAt,
    seller: { name: env.SHOP_NAME, address: env.SHOP_ADDRESS, email: env.SHOP_EMAIL },
  };
};

/** For orders that were confirmed before there were invoices. Runs when the server starts. */
const issueMissingInvoices = async () => {
  const missing = { status: { $in: HAS_INVOICE }, invoice: null };
  for (const { _id } of await Order.find(missing).sort({ createdAt: 1, _id: 1 }).select("_id").lean()) {
    await mongoose.connection.transaction(async (session) => {
      const order = await Order.findOne({ _id, ...missing }).session(session);
      if (!order) return;
      order.set("invoice", await newInvoice(session));
      await order.save({ session });
    });
  }
};

export { issueMissingInvoices, newInvoice };
