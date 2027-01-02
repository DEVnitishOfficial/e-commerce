import mongoose, { type ClientSession, type QueryFilter, type Types, type UpdateQuery } from "mongoose";
import { nextNumber } from "../models/counter.model.ts";
import Order, { type Order as OrderFields, type OrderDocument } from "../models/order.model.ts";
import Product from "../models/product.model.ts";
import Return, { type Return as ReturnFields, type ReturnDocument } from "../models/return.model.ts";
import User from "../models/user.model.ts";
import AppError from "../utils/AppError.ts";
import { todayInIndia } from "../utils/day.ts";
import type { ReturnEmail } from "../utils/emailKind.ts";
import { skipTo, toPage } from "../utils/page.ts";
import { RETURN_STATUSES, isReturnOpen, type ReturnStatus } from "../utils/returnStatus.ts";
import type { DbSession, Id } from "../utils/types.ts";
import type { Shipment } from "../validation/order.schema.ts";
import type {
  NewReturn,
  Pickup,
  RefundByHand,
  ReturnPreviewRequest,
  ShopReturnQuery,
} from "../validation/return.schema.ts";
import { addressDetails } from "./address.service.ts";
import { queueEmail } from "./email.service.ts";
import { CUSTOMER_FIELDS, returnStock, takeStock, toCustomer, toShipment, type WithCustomer } from "./order.service.ts";

// How a return works:
// 1. The customer asks for it. The pieces are marked in the order, so they cannot be returned twice, and the
//    stock for a replacement is reserved.
// 2. The shop approves it and sends a courier, or says why not.
// 3. The shop has the items. An online payment then goes back by itself, see refund.service.ts. For cash, the shop
//    sends the money to the customer's UPI id. A replacement is sent like an order.

/** These do not end in a refund. */
const WITHOUT_RESULT: ReturnStatus[] = ["REJECTED", "CANCELLED"];

type AnyReturn = ReturnFields & { _id: Types.ObjectId };
type Lines = ReturnPreviewRequest["items"];

// On the day of the pickup the courier may already have the parcel.
const canCancel = ({ status, pickup }: AnyReturn) =>
  status === "REQUESTED" || (status === "APPROVED" && Boolean(pickup && pickup.on > todayInIndia()));

const toPublicReturn = (found: AnyReturn) => ({
  _id: found._id,
  /** Such as "RT-10012". */
  returnNumber: found.returnNumber,
  order: found.order,
  orderNumber: found.orderNumber,
  kind: found.kind,
  reason: found.reason,
  note: found.note ?? null,
  items: found.items.map((item) => ({
    /** The id of the item in the order. */
    item: item.item,
    product: item.product,
    title: item.title,
    imageUrl: item.imageUrl,
    size: item.size,
    quantity: item.quantity,
    /** Null for a refund. */
    newSize: item.newSize ?? null,
  })),
  status: found.status,
  statusHistory: found.statusHistory.map(({ status, at }) => ({ status, at })),
  /** Null until the shop has approved it. "on" is a calendar day, such as "2027-01-31". */
  pickup: found.pickup ? { courier: found.pickup.courier, on: found.pickup.on } : null,
  rejectedBecause: found.rejectedBecause ?? null,
  /** Null for a replacement. */
  refund: found.refund
    ? {
        method: found.refund.method,
        amount: found.refund.amount,
        /** Null when the money goes back the way it was paid. */
        upiId: found.refund.upiId ?? null,
        /** For finding the money at the bank. */
        reference: found.refund.reference ?? null,
        refundedAt: found.refund.refundedAt ?? null,
      }
    : null,
  /** The parcel with the replacement. */
  shipment: found.shipment ? toShipment(found.shipment) : null,
  canCancel: canCancel(found),
  createdAt: found.createdAt,
});

/** The only thing that the shop can do next. Null when it has to wait or everything is done. */
type ReturnStep = "APPROVE" | "RECEIVE" | "REFUND" | "SHIP" | "DELIVER";
const nextStep = ({ status, kind, refund }: AnyReturn): ReturnStep | null => {
  if (status === "REQUESTED") return "APPROVE";
  if (status === "APPROVED") return "RECEIVE";
  if (status === "RECEIVED") {
    if (kind === "REPLACEMENT") return "SHIP";
    return refund?.method === "UPI" ? "REFUND" : null;
  }
  return status === "SHIPPED" ? "DELIVER" : null;
};

type ParentOrder = Pick<OrderFields, "shippingAddress" | "deliveredAt">;
type Filled = { order: (ParentOrder & { _id: Types.ObjectId }) | null } & WithCustomer;
const FILL = [
  { path: "user", select: CUSTOMER_FIELDS },
  { path: "order", select: "shippingAddress deliveredAt" },
];

// Expects "user" and "order" to be filled in.
const toShopReturn = (found: Omit<AnyReturn, "user" | "order"> & Filled) => {
  const { user, order, ...rest } = found;
  const plain = { ...rest, user: user?._id, order: order?._id } as AnyReturn;
  return {
    ...toPublicReturn(plain),
    nextStep: nextStep(plain),
    canReject: ["REQUESTED", "APPROVED"].includes(found.status),
    /** Null until the items are back. */
    isRestocked: found.isRestocked ?? null,
    /** Where the courier picks up, and brings a replacement to. */
    address: order && addressDetails(order.shippingAddress),
    deliveredAt: order?.deliveredAt ?? null,
    customer: toCustomer(user),
  };
};

const notFound = () => new AppError(404, "Return not found");

const findOwnOrder = async (userId: Id, orderId: Id, session: DbSession = null) => {
  const order = await Order.findOne({ _id: orderId, user: userId }).session(session);
  if (!order) throw new AppError(404, "Order not found");
  return order;
};

// The items of the order that are meant, when all of them can still be returned.
const pickItems = (order: OrderDocument, lines: Lines) => {
  if (order.status !== "DELIVERED") throw new AppError(409, "Only items that were delivered can be returned");
  if (!isReturnOpen(order.deliveredAt)) {
    throw new AppError(409, "The time to return these items is over");
  }
  return lines.map(({ itemId, quantity }) => {
    const item = order.items.find(({ _id }) => _id.equals(itemId));
    if (!item) throw new AppError(404, "This item is not part of the order");
    if (quantity > item.quantity - item.inReturn) {
      throw new AppError(409, `A return was already started for ${item.title}. Please check your returns`);
    }
    return { item, quantity };
  });
};

// What was paid for each piece of each item. A coupon made all of them cheaper by the same share. The amounts are
// whole rupees that always add up to what was paid, and they depend on nothing but the order.
const paidForPieces = (order: OrderDocument) => {
  const coupon = order.coupon?.discount ?? 0;
  const full = order.totalDiscountedPrice + coupon;
  let price = 0;
  let given = 0;
  return new Map(
    order.items.map((item) => {
      const pieces = Array.from({ length: item.quantity }, () => {
        price += item.unitDiscountedPrice;
        // Only the coupon is divided, so without one every piece gives back exactly its price.
        const upToHere = price - Math.ceil((price * coupon) / full);
        const piece = upToHere - given;
        given = upToHere;
        return piece;
      });
      return [String(item._id), pieces];
    })
  );
};

// Takes the amounts of pieces that no other return pays back, and keeps them with the return. So it does not matter
// in which groups the pieces come back, or what is cancelled in between.
const refundFor = async (order: OrderDocument, picked: ReturnType<typeof pickItems>, session: DbSession = null) => {
  const free = paidForPieces(order);
  const earlier = await Return.find({ order: order._id, kind: "REFUND", status: { $nin: WITHOUT_RESULT } })
    .session(session)
    .lean();
  for (const { item, paidPerPiece } of earlier.flatMap(({ items }) => items)) {
    const pieces = free.get(String(item)) ?? [];
    for (const amount of paidPerPiece ?? []) pieces.splice(pieces.indexOf(amount), 1);
  }
  const perItem = picked.map(({ item, quantity }) => (free.get(String(item._id)) ?? []).slice(0, quantity));
  return { amount: perItem.flat().reduce((sum, amount) => sum + amount, 0), perItem };
};

const previewReturn = async (userId: Id, orderId: Id, { items }: ReturnPreviewRequest) => {
  const order = await findOwnOrder(userId, orderId);
  const { amount } = await refundFor(order, pickItems(order, items));
  return { refundAmount: amount };
};

// What the customer can choose from.
const getReturnOptions = async (userId: Id, orderId: Id) => {
  const order = await findOwnOrder(userId, orderId);
  const products = await Product.find({ _id: { $in: order.items.map(({ product }) => product) }, deletedAt: null })
    .select("sizes")
    .lean();
  const sizes = new Map(products.map((product) => [String(product._id), product.sizes]));
  return {
    /** UPI: the order was paid in cash, so we need to know where to send the money. */
    refundMethod: order.paymentMethod === "ONLINE" ? ("ONLINE" as const) : ("UPI" as const),
    items: order.items.map((item) => ({
      _id: item._id,
      /** What is in stock for a replacement. */
      sizes: (sizes.get(String(item.product)) ?? [])
        .filter(({ quantity }) => quantity > 0)
        .map(({ name, quantity }) => ({ name, quantity })),
    })),
  };
};

const entry = (status: ReturnStatus, by?: Id) => ({ status, at: new Date(), by });

// Two requests for the same piece both change the order, so MongoDB makes one of them start again, and it then
// finds the piece taken.
const createReturn = (userId: Id, orderId: Id, request: NewReturn) =>
  mongoose.connection.transaction(async (session) => {
    const { kind, reason, note, items, upiId, requestKey } = request;
    const existing = await Return.findOne({ user: userId, requestKey }).session(session);
    if (existing) return toPublicReturn(existing);

    const order = await findOwnOrder(userId, orderId, session);
    const picked = pickItems(order, items);
    const isRefund = kind === "REFUND";
    const isCash = order.paymentMethod === "COD";
    if (isRefund && isCash && !upiId) {
      throw new AppError(400, "Validation failed", [{ field: "upiId", message: "is required to send the money" }]);
    }
    const refund = isRefund ? await refundFor(order, picked, session) : undefined;
    if (refund && refund.amount < 1) throw new AppError(409, "There is nothing to refund for these items");

    const returned = picked.map(({ item, quantity }, index) => ({
      item: item._id,
      product: item.product,
      title: item.title,
      imageUrl: item.imageUrl,
      size: item.size,
      quantity,
      paidPerPiece: refund?.perItem[index],
      newSize: isRefund ? undefined : (items[index]?.newSize ?? item.size),
    }));
    // One at a time: a transaction does not support parallel operations.
    for (const { product, title, newSize, quantity } of returned) {
      if (newSize) await takeStock({ product: { _id: product, title }, size: newSize, quantity }, session);
    }
    for (const { item, quantity } of picked) item.inReturn += quantity;
    await order.save({ session });

    const created = await new Return({
      returnNumber: `RT-${10000 + (await nextNumber("returns"))}`,
      order: order._id,
      orderNumber: order.orderNumber,
      user: userId,
      requestKey,
      kind,
      reason,
      note: note || undefined,
      items: returned,
      refund: refund && {
        method: isCash ? "UPI" : "ONLINE",
        amount: refund.amount,
        upiId: isCash ? upiId : undefined,
      },
      status: "REQUESTED",
      statusHistory: [entry("REQUESTED", userId)],
    }).save({ session });
    await queueEmail("RETURN_REQUESTED", { user: userId, orderReturn: created._id }, session);
    return toPublicReturn(created);
  });

const listOwnReturns = async (userId: Id, orderId: Id) => {
  const order = await findOwnOrder(userId, orderId);
  return (await Return.find({ order: order._id }).sort({ _id: -1 }).lean()).map(toPublicReturn);
};

type Move = {
  filter: QueryFilter<ReturnFields>;
  /** What must be true at that moment, besides the id. */
  only: QueryFilter<ReturnFields>;
  status: ReturnStatus;
  by: Id;
  changes?: UpdateQuery<ReturnFields>;
  refusal?: string;
  /** Needed, because the email about it is saved together with the change. */
  session: ClientSession;
};

// A replacement that has arrived needs no email, and one that is cancelled was cancelled by the customer.
const emailAbout = ({ status, kind }: AnyReturn): ReturnEmail | undefined => {
  if (status === "APPROVED") return "RETURN_APPROVED";
  if (status === "REJECTED") return "RETURN_REJECTED";
  if (status === "SHIPPED") return "RETURN_SHIPPED";
  return status === "COMPLETED" && kind === "REFUND" ? "RETURN_REFUNDED" : undefined;
};

// Changes the status only if the return is still where it has to be.
const moveReturn = async ({ filter, only, status, by, changes, refusal, session }: Move) => {
  const found = await Return.findOneAndUpdate(
    { $and: [filter, only] },
    { ...changes, status, $push: { statusHistory: entry(status, by) } },
    { returnDocument: "after", runValidators: true, session }
  );
  if (found) {
    const email = emailAbout(found);
    if (email) await queueEmail(email, { user: found.user, orderReturn: found._id }, session);
    return found;
  }

  const current = await Return.findOne(filter).session(session);
  if (!current) throw notFound();
  throw new AppError(409, refusal ?? `A return that is ${current.status} cannot become ${status}`);
};

// For a change that needs nothing else.
const moveAlone = (move: Omit<Move, "session">) =>
  mongoose.connection.transaction((session) => moveReturn({ ...move, session }));

// A replacement that is not sent after all. The reserved pieces can be sold again.
const releaseReplacement = async ({ items }: ReturnDocument, session: ClientSession) => {
  for (const { product, newSize, quantity } of items) {
    if (newSize) await returnStock({ product, size: newSize, quantity }, session);
  }
};

const cancelReturn = (userId: Id, returnId: Id) =>
  mongoose.connection.transaction(async (session) => {
    const found = await moveReturn({
      filter: { _id: returnId, user: userId },
      only: { $or: [{ status: "REQUESTED" }, { status: "APPROVED", "pickup.on": { $gt: todayInIndia() } }] },
      status: "CANCELLED",
      by: userId,
      refusal: "This return can no longer be cancelled",
      session,
    });
    await releaseReplacement(found, session);
    // The pieces can be returned again, as long as there is time.
    for (const { item, quantity } of found.items) {
      await Order.updateOne(
        { _id: found.order, "items._id": item },
        { $inc: { "items.$.inReturn": -quantity } },
        { session }
      );
    }
    return toPublicReturn(found);
  });

const toFilledReturn = async (found: ReturnDocument) =>
  toShopReturn((await found.populate<Filled>(FILL)).toObject() as Parameters<typeof toShopReturn>[0]);

const getReturnForShop = async (returnId: Id) => {
  const found = await Return.findById(returnId);
  if (!found) throw notFound();
  return toFilledReturn(found);
};

const listReturnsForShop = async (query: ShopReturnQuery) => {
  const { status, orderId, orderNumber, returnNumber, email, ...page } = query;
  const filter: QueryFilter<ReturnFields> = {
    ...(status && { status }),
    ...(orderId && { order: orderId }),
    ...(orderNumber && { orderNumber }),
    ...(returnNumber && { returnNumber }),
  };
  // An unknown email gives null, which matches no return.
  if (email) filter.user = (await User.exists({ email }))?._id ?? null;
  const [returns, totalItems] = await Promise.all([
    Return.find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .skip(skipTo(page))
      .limit(page.pageSize)
      .populate<Filled>(FILL)
      .lean(),
    Return.countDocuments(filter),
  ]);
  return toPage(returns.map(toShopReturn), totalItems, page);
};

// Such as { REQUESTED: 3, APPROVED: 0, ... }, so the shop sees what is waiting.
const countReturns = async () => {
  const groups = await Return.aggregate<{ _id: ReturnStatus; count: number }>([
    { $group: { _id: "$status", count: { $sum: 1 } } },
  ]);
  const counts = new Map(groups.map(({ _id, count }) => [_id, count]));
  const all = RETURN_STATUSES.map((status) => [status, counts.get(status) ?? 0]);
  return Object.fromEntries(all) as Record<ReturnStatus, number>;
};

const byId = (returnId: Id) => ({ _id: returnId });

// Also for an approved return, because a courier can miss the customer and come on another day.
const approveReturn = async (adminId: Id, returnId: Id, { courier, pickupOn }: Pickup) =>
  toFilledReturn(
    await moveAlone({
      filter: byId(returnId),
      only: { status: { $in: ["REQUESTED", "APPROVED"] } },
      status: "APPROVED",
      by: adminId,
      changes: { pickup: { courier, on: pickupOn } },
    })
  );

// The pieces stay marked in the order: the decision is final.
const rejectReturn = async (adminId: Id, returnId: Id, reason: string) =>
  toFilledReturn(
    await mongoose.connection.transaction(async (session) => {
      const found = await moveReturn({
        filter: byId(returnId),
        only: { status: { $in: ["REQUESTED", "APPROVED"] } },
        status: "REJECTED",
        by: adminId,
        changes: { rejectedBecause: reason },
        session,
      });
      await releaseReplacement(found, session);
      return found;
    })
  );

const receiveReturn = async (adminId: Id, returnId: Id, restock: boolean) =>
  toFilledReturn(
    await mongoose.connection.transaction(async (session) => {
      const before = await Return.findById(returnId).session(session);
      const isOnline = before?.refund?.method === "ONLINE";
      const found = await moveReturn({
        filter: byId(returnId),
        only: { status: "APPROVED" },
        status: "RECEIVED",
        by: adminId,
        changes: { isRestocked: restock, ...(isOnline && { "refund.checkAt": new Date() }) },
        session,
      });
      for (const item of restock ? found.items : []) {
        const { matchedCount } = await returnStock(item, session);
        if (matchedCount) continue;
        throw new AppError(
          400,
          `${item.title} no longer has the size ${item.size}. Add the size to the product again, or do not put it back into stock`
        );
      }
      return found;
    })
  );

const recordRefund = async (adminId: Id, returnId: Id, { reference }: RefundByHand) =>
  toFilledReturn(
    await moveAlone({
      filter: byId(returnId),
      only: { status: "RECEIVED", "refund.method": "UPI" },
      status: "COMPLETED",
      by: adminId,
      changes: { "refund.reference": reference, "refund.refundedAt": new Date() },
      refusal: "Only a refund for an order that was paid in cash can be recorded, once the items are back",
    })
  );

const shipReplacement = async (adminId: Id, returnId: Id, shipment: Shipment) =>
  toFilledReturn(
    await moveAlone({
      filter: byId(returnId),
      only: { status: "RECEIVED", kind: "REPLACEMENT" },
      status: "SHIPPED",
      by: adminId,
      changes: { shipment },
      refusal: "Only a replacement can be sent, once the items are back",
    })
  );

const deliverReplacement = async (adminId: Id, returnId: Id) =>
  toFilledReturn(
    await moveAlone({ filter: byId(returnId), only: { status: "SHIPPED" }, status: "COMPLETED", by: adminId })
  );

export {
  toPublicReturn,
  previewReturn,
  getReturnOptions,
  createReturn,
  listOwnReturns,
  cancelReturn,
  getReturnForShop,
  listReturnsForShop,
  countReturns,
  approveReturn,
  rejectReturn,
  receiveReturn,
  recordRefund,
  shipReplacement,
  deliverReplacement,
};
export type { ReturnStep };
