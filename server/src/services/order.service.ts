import { isDeepStrictEqual } from "node:util";
import mongoose, { type ClientSession, type QueryFilter, type Types, type UpdateQuery } from "mongoose";
import { isOnlinePaymentReady } from "../config/razorpay.ts";
import ClosedRequest from "../models/closedRequest.model.ts";
import { nextNumber } from "../models/counter.model.ts";
import Order, { type Order as OrderFields, type OrderDocument } from "../models/order.model.ts";
import Product from "../models/product.model.ts";
import User, { type UserDocument } from "../models/user.model.ts";
import AppError from "../utils/AppError.ts";
import type { OrderEmail } from "../utils/emailKind.ts";
import { ORDER_STATUSES, type OrderStatus, type PaymentMethod } from "../utils/orderStatus.ts";
import { skipTo, toPage } from "../utils/page.ts";
import { isReturnOpen, lastReturnDay } from "../utils/returnStatus.ts";
import type { Id } from "../utils/types.ts";
import type { PageRequest } from "../validation/common.ts";
import type {
  NewOrder,
  OrderHistoryQuery,
  PreviewRequest,
  Shipment,
  ShopOrderQuery,
} from "../validation/order.schema.ts";
import { addressDetails, findDefaultAddress, findOwnAddress } from "./address.service.ts";
import { emptyCart, isBuyable, loadCart, priceCart, returnToCart, type BuyableItem } from "./cart.service.ts";
import { returnCoupon, takeCoupon } from "./coupon.service.ts";
import { queueEmail } from "./email.service.ts";
import { newInvoice } from "./invoice.service.ts";

const MINUTE_MS = 60 * 1000;
const PAY_WITHIN_MS = 15 * MINUTE_MS;
// A payment made in the last second still has to reach us before the order is given up.
const PAYMENT_GRACE_MS = 2 * MINUTE_MS;
const CUSTOMER_CAN_CANCEL: OrderStatus[] = ["PENDING", "PLACED", "CONFIRMED"];
// The shop can also close an order whose parcel came back, for example because the customer refused it.
// It cannot touch an order that is waiting for payment, which ends by itself.
const SHOP_CAN_CANCEL: OrderStatus[] = ["PLACED", "CONFIRMED", "SHIPPED", "OUT_FOR_DELIVERY"];
// Each status can only be reached from the one before it.
const NEXT_STATUS: Partial<Record<OrderStatus, OrderStatus>> = {
  PLACED: "CONFIRMED",
  CONFIRMED: "SHIPPED",
  SHIPPED: "OUT_FOR_DELIVERY",
  OUT_FOR_DELIVERY: "DELIVERED",
};

// The first order is TA-10001.
const newOrderNumber = async () => `TA-${10000 + (await nextNumber("orders"))}`;

/** An order as a document or as plain data. The user can be an id or filled in, so it is left out here. */
type AnyOrder = Omit<OrderFields, "user"> & { _id: Types.ObjectId };

// Orders from before returns existed have no "inReturn" when they are read as plain data.
const toPublicItem = (item: AnyOrder["items"][number], canReturn: boolean) => ({
  _id: item._id,
  product: item.product,
  title: item.title,
  brand: item.brand,
  color: item.color,
  imageUrl: item.imageUrl,
  size: item.size,
  quantity: item.quantity,
  /** For one piece. */
  unitPrice: item.unitPrice,
  unitDiscountedPrice: item.unitDiscountedPrice,
  /** How many are part of a return. */
  inReturn: item.inReturn ?? 0,
  /** How many can be returned now. */
  returnable: canReturn ? item.quantity - (item.inReturn ?? 0) : 0,
});

const toShipment = (shipment: NonNullable<OrderFields["shipment"]>) => ({
  courier: shipment.courier,
  trackingNumber: shipment.trackingNumber,
  trackingUrl: shipment.trackingUrl,
  /** A calendar day, such as "2027-01-05". */
  expectedDelivery: shipment.expectedDelivery,
});

const canReturnItems = ({ status, deliveredAt }: AnyOrder) => status === "DELIVERED" && isReturnOpen(deliveredAt);

const toPublicOrder = (order: AnyOrder) => ({
  _id: order._id,
  /** Such as "TA-10245". */
  orderNumber: order.orderNumber,
  status: order.status,
  statusHistory: order.statusHistory.map(({ status, at }) => ({ status, at })),
  items: order.items.map((item) => toPublicItem(item, canReturnItems(order))),
  shippingAddress: addressDetails(order.shippingAddress),
  totalItems: order.totalItems,
  totalPrice: order.totalPrice,
  /** What the customer pays, after all discounts. */
  totalDiscountedPrice: order.totalDiscountedPrice,
  /** From reduced products only. The coupon comes on top. */
  discount: order.discount,
  /** Null when none was used. */
  coupon: order.coupon ? { code: order.coupon.code, discount: order.coupon.discount } : null,
  paymentMethod: order.paymentMethod,
  /** CANCELLED: nothing was paid, and nothing has to be. */
  paymentStatus: order.paymentStatus,
  /** Null for cash on delivery. */
  payment: order.payment
    ? {
        /** The order ends by itself when it is not paid before this. */
        payBy: order.payment.expiresAt,
        /** Such as "upi" or "card". */
        method: order.payment.method ?? null,
        paidAt: order.payment.paidAt ?? null,
        refundedAt: order.payment.refundedAt ?? null,
      }
    : null,
  /** Null until the shop confirms the order. */
  invoice: order.invoice ? { number: order.invoice.number, issuedAt: order.invoice.issuedAt } : null,
  shipment: order.shipment ? toShipment(order.shipment) : null,
  deliveredAt: order.deliveredAt ?? null,
  /** The last day for a return, such as "2027-01-12". Null until the order is delivered. */
  returnUntil: order.deliveredAt ? lastReturnDay(order.deliveredAt) : null,
  cancellation: order.cancellation
    ? { by: order.cancellation.by, reason: order.cancellation.reason }
    : null,
  canCancel: CUSTOMER_CAN_CANCEL.includes(order.status),
  createdAt: order.createdAt,
});

const CUSTOMER_FIELDS = "firstName lastName email mobileNo";
/** Null when the account was deleted. */
type WithCustomer = {
  user: Pick<UserDocument, "_id" | "firstName" | "lastName" | "email" | "mobileNo"> | null;
};

/** Null when the account no longer exists. */
const toCustomer = (user: WithCustomer["user"]) =>
  user && {
    _id: user._id,
    firstName: user.firstName,
    lastName: user.lastName,
    email: user.email,
    mobileNo: user.mobileNo,
  };

// Expects "user" to be populated with CUSTOMER_FIELDS.
const toAdminOrder = (order: AnyOrder & WithCustomer) => ({
  ...toPublicOrder(order),
  canCancel: SHOP_CAN_CANCEL.includes(order.status),
  /** The only status it can get next. Null when it is finished. */
  nextStatus: NEXT_STATUS[order.status] ?? null,
  /** For finding the payment in the Razorpay dashboard. Null when nothing was paid online. */
  gatewayPaymentId: order.payment?.paymentId ?? null,
  /** Null when the account no longer exists. */
  customer: toCustomer(order.user),
});

const statusEntry = (status: OrderStatus, by?: Id) => ({ status, at: new Date(), by });

const paymentMethods = (): PaymentMethod[] => (isOnlinePaymentReady() ? ["ONLINE", "COD"] : ["COD"]);

// What the customer sees before ordering. Saves nothing.
const previewCheckout = async (userId: Id, { addressId }: PreviewRequest) => {
  const [cart, address] = await Promise.all([
    loadCart(userId).then((loaded) => priceCart(loaded)),
    addressId ? findOwnAddress(userId, addressId) : findDefaultAddress(userId),
  ]);
  return {
    ...cart,
    canCheckout: cart.canCheckout && Boolean(address),
    shippingAddress: address && { _id: address._id, ...addressDetails(address) },
    paymentMethods: paymentMethods(),
  };
};

type Wanted = { product: { _id: Id; title: string }; size: string; quantity: number };

// Checks and reduces the stock in one operation, so two customers cannot both buy the last piece.
const takeStock = async ({ product, size, quantity }: Wanted, session: ClientSession) => {
  const { modifiedCount } = await Product.updateOne(
    { _id: product._id, deletedAt: null, sizes: { $elemMatch: { name: size, quantity: { $gte: quantity } } } },
    { $inc: { "sizes.$.quantity": -quantity, quantity: -quantity } },
    { session }
  );
  if (modifiedCount !== 1) throw new AppError(409, `${product.title} (${size}) is no longer available`);
};

// Matches nothing if the admin has removed this size since. Then there is nothing to put back.
const returnStock = (
  { product, size, quantity }: { product: Id; size: string; quantity: number },
  session: ClientSession
) =>
  Product.updateOne(
    { _id: product, "sizes.name": size },
    { $inc: { "sizes.$.quantity": quantity, quantity } },
    { session }
  );

const toOrderItem = ({ product, size, quantity }: BuyableItem) => ({
  product: product._id,
  title: product.title,
  brand: product.brand,
  color: product.color,
  imageUrl: product.imageUrl,
  size,
  quantity,
  unitPrice: product.price,
  unitDiscountedPrice: product.discountedPrice,
});

const toSeenItem = ({ product, size, quantity }: BuyableItem) => ({ productId: String(product._id), size, quantity });

// Saving the order, taking the stock and emptying the cart all happen, or none of them does.
// Sending the request twice is safe: the second one gets the same order back, or finds an empty cart when it
// has no requestKey.
// An online order is PENDING until it is paid. Its stock is taken now, so nobody pays for something that is gone.
const createOrder = (userId: Id, purchase: NewOrder) =>
  mongoose.connection.transaction(async (session) => {
    const { addressId, paymentMethod, expectedTotal, expectedItems, expectedAddress, requestKey } = purchase;
    const existing = requestKey && (await Order.findOne({ user: userId, requestKey }).session(session));
    if (existing) return toPublicOrder(existing);
    if (requestKey && (await ClosedRequest.exists({ user: userId, requestKey }).session(session))) {
      throw new AppError(409, "This order was cancelled. To order again, please start from your bag");
    }

    if (!paymentMethods().includes(paymentMethod)) {
      throw new AppError(409, "Online payment is not available right now. Please pay in cash on delivery");
    }
    const cart = await loadCart(userId, session);
    const priced = await priceCart(cart, session);
    const { items } = priced;
    if (!items.length) throw new AppError(409, "Your bag is empty");
    if (!items.every(isBuyable)) {
      throw new AppError(409, "Some items in your bag cannot be bought right now. Please check your bag");
    }
    if (expectedItems && !isDeepStrictEqual(items.map(toSeenItem), expectedItems)) {
      throw new AppError(409, "Your bag has changed. Please check your items");
    }
    if (priced.totalDiscountedPrice !== expectedTotal) {
      throw new AppError(409, "The price of your bag has changed. Please check the new total");
    }
    const address = await findOwnAddress(userId, addressId, session);
    if (expectedAddress && !isDeepStrictEqual(addressDetails(address), expectedAddress)) {
      throw new AppError(409, "The delivery address has changed. Please check it");
    }

    // One at a time: a transaction does not support parallel operations.
    for (const item of items) await takeStock(item, session);
    // Priced in this transaction a moment ago. One that saves nothing is left out, and so stays unused.
    const coupon = priced.coupon?.discount
      ? { code: priced.coupon.code, discount: priced.coupon.discount }
      : undefined;
    if (coupon) await takeCoupon(coupon.code, session);

    const isOnline = paymentMethod === "ONLINE";
    const status = isOnline ? "PENDING" : "PLACED";
    const expiresAt = new Date(Date.now() + PAY_WITHIN_MS);
    const order = await new Order({
      user: userId,
      orderNumber: await newOrderNumber(),
      requestKey,
      items: items.map(toOrderItem),
      shippingAddress: addressDetails(address),
      totalItems: priced.totalItems,
      totalPrice: priced.totalPrice,
      totalDiscountedPrice: priced.totalDiscountedPrice,
      discount: priced.discount,
      coupon,
      paymentMethod,
      ...(isOnline && {
        payment: { expiresAt, checkAt: new Date(expiresAt.getTime() + PAYMENT_GRACE_MS) },
      }),
      status,
      statusHistory: [statusEntry(status, userId)],
    }).save({ session });
    // For an online order, this is sent once it is paid.
    if (!isOnline) await queueEmail("ORDER_PLACED", { user: userId, order: order._id }, session);

    cart.set(emptyCart);
    await cart.save({ session });
    return toPublicOrder(order);
  });

const populateCustomer = (order: OrderDocument) => order.populate<WithCustomer>("user", CUSTOMER_FIELDS);

// The owner is part of the query. Another customer's order is reported as missing.
const findVisibleOrder = async (user: UserDocument, orderId: Id) => {
  const isAdmin = user.role === "ADMIN";
  const order = await Order.findOne({ _id: orderId, ...(!isAdmin && { user: user._id }) });
  if (!order) throw new AppError(404, "Order not found");
  return order;
};

const findOrderById = async (user: UserDocument, orderId: Id) => {
  const order = await findVisibleOrder(user, orderId);
  // Admins also shop. Their own order follows the rules for customers.
  return order.user.equals(user._id) ? toPublicOrder(order) : toAdminOrder(await populateCustomer(order));
};

const findNewest = (filter: QueryFilter<OrderFields>, page: PageRequest) =>
  Order.find(filter).sort({ createdAt: -1, _id: -1 }).skip(skipTo(page)).limit(page.pageSize);

const userOrderHistory = async (userId: Id, { status, ...page }: OrderHistoryQuery) => {
  const filter = { user: userId, ...(status && { status: { $in: status } }) };
  const [orders, totalItems] = await Promise.all([findNewest(filter, page).lean(), Order.countDocuments(filter)]);
  return toPage(orders.map(toPublicOrder), totalItems, page);
};

const getAllOrders = async (query: ShopOrderQuery) => {
  const { status, paymentStatus, orderId, orderNumber, email, from, to, ...page } = query;
  const filter: QueryFilter<OrderFields> = {
    ...(status && { status }),
    ...(paymentStatus && { paymentStatus }),
    ...(orderId && { _id: orderId }),
    ...(orderNumber && { orderNumber }),
  };
  // An unknown email gives null, which matches no order.
  if (email) filter.user = (await User.exists({ email }))?._id ?? null;
  if (from || to) filter.createdAt = { ...(from && { $gte: from }), ...(to && { $lt: to }) };
  const [orders, totalItems] = await Promise.all([
    findNewest(filter, page).populate<WithCustomer>("user", CUSTOMER_FIELDS).lean(),
    Order.countDocuments(filter),
  ]);
  return toPage(orders.map(toAdminOrder), totalItems, page);
};

// As the shop sees it, also when the admin placed the order themself.
const findOrderForShop = async (orderId: Id) => {
  const order = await Order.findById(orderId);
  if (!order) throw new AppError(404, "Order not found");
  return toAdminOrder(await populateCustomer(order));
};

// Such as { PLACED: 3, CONFIRMED: 0, ... }, so the shop sees what is waiting.
const countOrders = async () => {
  const groups = await Order.aggregate<{ _id: OrderStatus; count: number }>([
    { $group: { _id: "$status", count: { $sum: 1 } } },
  ]);
  const counts = new Map(groups.map(({ _id, count }) => [_id, count]));
  const all = ORDER_STATUSES.map((status) => [status, counts.get(status) ?? 0]);
  return Object.fromEntries(all) as Record<OrderStatus, number>;
};

type Move = {
  filter: { _id: Id; user?: Id };
  allowed: OrderStatus[];
  status: OrderStatus;
  /** Missing when the server does it by itself. */
  by?: Id;
  changes?: UpdateQuery<OrderFields>;
  /** Why it is refused, for an order in this status. */
  refusal?: (status: OrderStatus) => string;
  /** Needed, because the email about it is saved together with the change. */
  session: ClientSession;
};

const EMAIL_ABOUT: Partial<Record<OrderStatus, OrderEmail>> = {
  SHIPPED: "ORDER_SHIPPED",
  OUT_FOR_DELIVERY: "ORDER_OUT_FOR_DELIVERY",
  DELIVERED: "ORDER_DELIVERED",
  CANCELLED: "ORDER_CANCELLED",
};

// Changes the status only if the order still has one of the allowed statuses at that moment.
const moveOrder = async ({ filter, allowed, status, by, changes = {}, refusal, session }: Move) => {
  const order = await Order.findOneAndUpdate(
    { ...filter, status: { $in: allowed } },
    { ...changes, status, $push: { statusHistory: statusEntry(status, by) } },
    { returnDocument: "after", runValidators: true, session }
  );
  if (order) {
    const kind = EMAIL_ABOUT[status];
    if (kind) await queueEmail(kind, { user: order.user, order: order._id }, session);
    return order;
  }

  const current = await Order.findOne(filter).session(session);
  if (!current) throw new AppError(404, "Order not found");
  throw new AppError(409, refusal?.(current.status) ?? `An order that is ${current.status} cannot become ${status}`);
};

// What the cancelled order still needs. "checkAt" makes the server look at the payment, see payment.service.ts.
const closePayment = (order: OrderDocument | null): UpdateQuery<OrderFields> => {
  if (order?.paymentMethod !== "ONLINE") return { paymentStatus: "CANCELLED" };
  if (order.paymentStatus === "PAID") return { paymentStatus: "REFUND_PENDING", "payment.checkAt": new Date() };
  // The customer may be paying at this moment.
  const isAtGateway = Boolean(order.payment?.gatewayOrderId);
  return {
    paymentStatus: "CANCELLED",
    "payment.checkAt": isAtGateway ? new Date(Date.now() + PAYMENT_GRACE_MS) : null,
  };
};

const cancel = ({ changes, ...move }: Omit<Move, "status" | "session">) =>
  mongoose.connection.transaction(async (session) => {
    // If the order changes after this, the transaction starts again.
    const before = await Order.findOne(move.filter).session(session);
    const order = await moveOrder({
      ...move,
      changes: { ...changes, ...closePayment(before) },
      status: "CANCELLED",
      session,
    });
    if (before?.status === "PENDING") await returnToCart(order, session);
    if (order.coupon) await returnCoupon(order.coupon.code, session);
    for (const item of order.items) await returnStock(item, session);
    return order;
  });

const cannotCancel = (status: OrderStatus) => {
  if (status === "CANCELLED") return "This order is already cancelled";
  if (status === "DELIVERED") return "This order has been delivered and can no longer be cancelled";
  return "This order is already on its way and can no longer be cancelled";
};

const cancelOwnOrder = async (userId: Id, orderId: Id, reason?: string) =>
  toPublicOrder(
    await cancel({
      filter: { _id: orderId, user: userId },
      allowed: CUSTOMER_CAN_CANCEL,
      by: userId,
      changes: { cancellation: { by: "CUSTOMER", reason } },
      refusal: cannotCancel,
    })
  );

const cancelByShop = async (adminId: Id, orderId: Id, reason: string) => {
  const order = await cancel({
    filter: { _id: orderId },
    allowed: SHOP_CAN_CANCEL,
    by: adminId,
    changes: { cancellation: { by: "SHOP", reason } },
  });
  return toAdminOrder(await populateCustomer(order));
};

// The customer did not pay in time.
const releaseUnpaidOrder = (orderId: Id) =>
  cancel({
    filter: { _id: orderId },
    allowed: ["PENDING"],
    changes: { cancellation: { by: "SYSTEM", reason: "The payment was not completed in time" } },
  });

const advanceOrder = async (
  adminId: Id,
  orderId: Id,
  status: OrderStatus,
  changes?: UpdateQuery<OrderFields>
) => {
  const allowed = ORDER_STATUSES.filter((previous) => NEXT_STATUS[previous] === status);
  const order = await mongoose.connection.transaction((session) =>
    moveOrder({ filter: { _id: orderId }, allowed, status, by: adminId, changes, session })
  );
  return toAdminOrder(await populateCustomer(order));
};

// The invoice is made now, because the shop puts it into the parcel.
const confirmOrder = async (adminId: Id, orderId: Id) => {
  const order = await mongoose.connection.transaction(async (session) => {
    const confirmed = await moveOrder({
      filter: { _id: orderId },
      allowed: ["PLACED"],
      status: "CONFIRMED",
      by: adminId,
      session,
    });
    confirmed.set("invoice", await newInvoice(session));
    return confirmed.save({ session });
  });
  return toAdminOrder(await populateCustomer(order));
};
const shipOrder = (adminId: Id, orderId: Id, shipment: Shipment) =>
  advanceOrder(adminId, orderId, "SHIPPED", { shipment });
const sendOutForDelivery = (adminId: Id, orderId: Id) =>
  advanceOrder(adminId, orderId, "OUT_FOR_DELIVERY");
// An online order is paid before, and cash is collected at the door. So a delivered order is always paid.
const deliverOrder = (adminId: Id, orderId: Id) =>
  advanceOrder(adminId, orderId, "DELIVERED", { deliveredAt: new Date(), paymentStatus: "PAID" });

const deleteOrder = (orderId: Id) =>
  mongoose.connection.transaction(async (session) => {
    const order = await Order.findOneAndDelete(
      // An invoice has to be kept, also when the order was cancelled after it.
      { _id: orderId, status: "CANCELLED", paymentStatus: "CANCELLED", "payment.checkAt": null, invoice: null },
      { session }
    );
    if (order) {
      const { user, requestKey } = order;
      if (requestKey) await ClosedRequest.create([{ user, requestKey }], { session });
      return;
    }
    if (await Order.exists({ _id: orderId }).session(session)) {
      throw new AppError(409, "Only cancelled orders without an invoice that were never paid can be deleted, once their payment is checked");
    }
    throw new AppError(404, "Order not found");
  });

export {
  CUSTOMER_FIELDS,
  toCustomer,
  toShipment,
  takeStock,
  returnStock,
  toPublicOrder,
  statusEntry,
  previewCheckout,
  createOrder,
  findOrderById,
  findVisibleOrder,
  userOrderHistory,
  getAllOrders,
  findOrderForShop,
  countOrders,
  cancelOwnOrder,
  cancelByShop,
  releaseUnpaidOrder,
  confirmOrder,
  shipOrder,
  sendOutForDelivery,
  deliverOrder,
  deleteOrder,
};
export type { WithCustomer };
