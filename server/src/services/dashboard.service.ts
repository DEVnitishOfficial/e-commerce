import type { Types } from "mongoose";
import Order from "../models/order.model.ts";
import Return from "../models/return.model.ts";
import { addDays, startOfDayInIndia, todayInIndia } from "../utils/day.ts";
import type { OrderStatus } from "../utils/orderStatus.ts";
import { findLowProducts } from "./product.service.ts";

// 91 days are 13 whole weeks.
const SALES_DAYS = [7, 30, 91] as const;
const DAY_MS = 24 * 60 * 60 * 1000;
const SHOWN_PRODUCTS = 5;

// An unpaid order is not a sale yet, and a cancelled one not any more. So a day can get smaller afterwards.
const NOT_SOLD: OrderStatus[] = ["PENDING", "CANCELLED"];

type Span = { from: Date; to: Date };

const inSpan = ({ from, to }: Span) => ({ $gte: from, $lt: to });
const soldIn = (span: Span) => ({ $match: { createdAt: inSpan(span), status: { $nin: NOT_SOLD } } });

const salesByDay = (span: Span) =>
  Order.aggregate<{ _id: string; sales: number; orders: number }>([
    soldIn(span),
    {
      $group: {
        _id: { $dateToString: { date: "$createdAt", format: "%Y-%m-%d", timezone: "Asia/Kolkata" } },
        sales: { $sum: "$totalDiscountedPrice" },
        orders: { $sum: 1 },
      },
    },
  ]);

const refundedIn = async (span: Span) => {
  const [found] = await Return.aggregate<{ amount: number }>([
    { $match: { "refund.refundedAt": inSpan(span) } },
    { $group: { _id: null, amount: { $sum: "$refund.amount" } } },
  ]);
  return found?.amount ?? 0;
};

type Sold = { _id: Types.ObjectId; title: string; imageUrl: string; pieces: number };

// With the title and the photo of the latest order.
const soldProducts = (span: Span) =>
  Order.aggregate<Sold>([
    soldIn(span),
    { $sort: { createdAt: -1 } },
    { $unwind: "$items" },
    {
      $group: {
        _id: "$items.product",
        title: { $first: "$items.title" },
        imageUrl: { $first: "$items.imageUrl" },
        pieces: { $sum: "$items.quantity" },
      },
    },
    { $sort: { pieces: -1, _id: 1 } },
  ]);

const sumUp = (days: { sales: number; orders: number }[], refunded: number) => ({
  sales: days.reduce((total, { sales }) => total + sales, 0),
  orders: days.reduce((total, { orders }) => total + orders, 0),
  /** Sent back for returns in this time, also when the order is older. */
  refunded,
});

/** What was sold in the last days, in Indian time. Today counts as one of them. */
const getDashboard = async (days: (typeof SALES_DAYS)[number]) => {
  const today = todayInIndia();
  const firstDay = addDays(today, 1 - days);
  const span = { from: startOfDayInIndia(firstDay), to: new Date() };
  // It also ends at this time of the day. Comparing with whole days would make every morning look bad.
  const before = {
    from: new Date(span.from.getTime() - days * DAY_MS),
    to: new Date(span.to.getTime() - days * DAY_MS),
  };
  const [byDay, byDayBefore, refunded, refundedBefore, sold, low] = await Promise.all([
    salesByDay(span),
    salesByDay(before),
    refundedIn(span),
    refundedIn(before),
    soldProducts(span),
    findLowProducts(),
  ]);

  const found = new Map(byDay.map((day) => [day._id, day]));
  const pieces = new Map(sold.map((product) => [String(product._id), product.pieces]));
  const runningLow = low.map((product) => ({ ...product, pieces: pieces.get(String(product._id)) ?? 0 }));
  return {
    current: sumUp(byDay, refunded),
    /** The same number of days before, until the same time of the day. */
    previous: sumUp(byDayBefore, refundedBefore),
    /** Every day, the oldest first, also those without orders. */
    daily: Array.from({ length: days }, (_, index) => {
      const day = addDays(firstDay, index);
      return { day, sales: found.get(day)?.sales ?? 0, orders: found.get(day)?.orders ?? 0 };
    }),
    bestSellers: sold.slice(0, SHOWN_PRODUCTS),
    /** What sells most comes first, because it is missed most. */
    runningLow: runningLow.sort((a, b) => b.pieces - a.pieces).slice(0, SHOWN_PRODUCTS),
  };
};

export { SALES_DAYS, getDashboard };
