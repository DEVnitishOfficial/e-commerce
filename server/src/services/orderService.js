import { isDeepStrictEqual } from "node:util";
import mongoose from "mongoose";
import { isOnlinePaymentReady } from "../config/razorpay.ts";
import ClosedRequest from "../models/closedRequest.model.js";
import { nextNumber } from "../models/counter.model.js";
import Order from "../models/order.model.js";
import { ORDER_STATUSES } from "../utils/orderStatus.ts";
import Product from "../models/product.model.js";
import User from "../models/user.model.js";
import AppError from "../utils/AppError.ts";
import { addressDetails, findDefaultAddress, findOwnAddress } from "./address.service.js";
import { loadCart, priceCart, returnToCart } from "./cart.service.js";

const MINUTE_MS = 60 * 1000;
const PAY_WITHIN_MS = 15 * MINUTE_MS;
// A payment made in the last second still has to reach us before the order is given up.
const PAYMENT_GRACE_MS = 2 * MINUTE_MS;
const CUSTOMER_CAN_CANCEL = ["PENDING", "PLACED", "CONFIRMED"];
// The shop can also close an order whose parcel came back, for example because the customer refused it.
// It cannot touch an order that is waiting for payment, which ends by itself.
const SHOP_CAN_CANCEL = ["PLACED", "CONFIRMED", "SHIPPED", "OUT_FOR_DELIVERY"];
// Each status can only be reached from the one before it.
const NEXT_STATUS = {
  PLACED: "CONFIRMED",
  CONFIRMED: "SHIPPED",
  SHIPPED: "OUT_FOR_DELIVERY",
  OUT_FOR_DELIVERY: "DELIVERED",
};

// The first order is TA-10001.
const newOrderNumber = async () => `TA-${10000 + (await nextNumber("orders"))}`;

const toPublicOrder = (order) => ({
  _id: order._id,
  orderNumber: order.orderNumber,
  status: order.status,
  statusHistory: order.statusHistory.map(({ status, at }) => ({ status, at })),
  items: order.items,
  shippingAddress: order.shippingAddress,
  totalItems: order.totalItems,
  totalPrice: order.totalPrice,
  totalDiscountedPrice: order.totalDiscountedPrice,
  discount: order.discount,
  paymentMethod: order.paymentMethod,
  paymentStatus: order.paymentStatus,
  payment:
    order.paymentMethod === "ONLINE"
      ? {
          payBy: order.payment.expiresAt,
          method: order.payment.method ?? null,
          paidAt: order.payment.paidAt ?? null,
          refundedAt: order.payment.refundedAt ?? null,
        }
      : null,
  shipment: order.shipment?.courier
    ? {
        courier: order.shipment.courier,
        trackingNumber: order.shipment.trackingNumber,
        trackingUrl: order.shipment.trackingUrl,
        expectedDelivery: order.shipment.expectedDelivery,
      }
    : null,
  deliveredAt: order.deliveredAt ?? null,
  cancellation: order.cancellation?.by
    ? { by: order.cancellation.by, reason: order.cancellation.reason }
    : null,
  canCancel: CUSTOMER_CAN_CANCEL.includes(order.status),
  createdAt: order.createdAt,
});

const CUSTOMER_FIELDS = "firstName lastName email mobileNo";

// Expects "user" to be populated with CUSTOMER_FIELDS.
const toAdminOrder = (order) => ({
  ...toPublicOrder(order),
  canCancel: SHOP_CAN_CANCEL.includes(order.status),
  nextStatus: NEXT_STATUS[order.status] ?? null,
  // For finding the payment in the Razorpay dashboard.
  gatewayPaymentId: order.payment?.paymentId ?? null,
  customer: order.user && {
    _id: order.user._id,
    firstName: order.user.firstName,
    lastName: order.user.lastName,
    email: order.user.email,
    mobileNo: order.user.mobileNo,
  },
});

const statusEntry = (status, by) => ({ status, at: new Date(), by });

const paymentMethods = () => (isOnlinePaymentReady() ? ["ONLINE", "COD"] : ["COD"]);

// What the customer sees before ordering. Saves nothing.
const previewCheckout = async (userId, { addressId }) => {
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

// Checks and reduces the stock in one operation, so two customers cannot both buy the last piece.
const takeStock = async ({ product, size, quantity }, session) => {
  const { modifiedCount } = await Product.updateOne(
    { _id: product._id, deletedAt: null, sizes: { $elemMatch: { name: size, quantity: { $gte: quantity } } } },
    { $inc: { "sizes.$.quantity": -quantity, quantity: -quantity } },
    { session }
  );
  if (modifiedCount !== 1) throw new AppError(409, `${product.title} (${size}) is no longer available`);
};

// Matches nothing if the admin has removed this size since. Then there is nothing to put back.
const returnStock = ({ product, size, quantity }, session) =>
  Product.updateOne(
    { _id: product, "sizes.name": size },
    { $inc: { "sizes.$.quantity": quantity, quantity } },
    { session }
  );

const toOrderItem = ({ product, size, quantity }) => ({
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

const toSeenItem = ({ product, size, quantity }) => ({ productId: String(product._id), size, quantity });

// Saving the order, taking the stock and emptying the cart all happen, or none of them does.
// Sending the request twice is safe: the second one gets the same order back, or finds an empty cart when it
// has no requestKey.
// An online order is PENDING until it is paid. Its stock is taken now, so nobody pays for something that is gone.
const createOrder = (userId, purchase) =>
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
    if (!priced.items.length) throw new AppError(409, "Your bag is empty");
    if (!priced.canCheckout) {
      throw new AppError(409, "Some items in your bag cannot be bought right now. Please check your bag");
    }
    if (expectedItems && !isDeepStrictEqual(priced.items.map(toSeenItem), expectedItems)) {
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
    for (const item of priced.items) await takeStock(item, session);

    const isOnline = paymentMethod === "ONLINE";
    const status = isOnline ? "PENDING" : "PLACED";
    const expiresAt = new Date(Date.now() + PAY_WITHIN_MS);
    const [order] = await Order.create(
      [
        {
          user: userId,
          orderNumber: await newOrderNumber(),
          requestKey,
          items: priced.items.map(toOrderItem),
          shippingAddress: addressDetails(address),
          totalItems: priced.totalItems,
          totalPrice: priced.totalPrice,
          totalDiscountedPrice: priced.totalDiscountedPrice,
          discount: priced.discount,
          paymentMethod,
          ...(isOnline && {
            payment: { expiresAt, checkAt: new Date(expiresAt.getTime() + PAYMENT_GRACE_MS) },
          }),
          status,
          statusHistory: [statusEntry(status, userId)],
        },
      ],
      { session }
    );

    cart.items = [];
    await cart.save({ session });
    return toPublicOrder(order);
  });

const populateCustomer = (order) => order.populate("user", CUSTOMER_FIELDS);

// The owner is part of the query. Another customer's order is reported as missing.
const findOrderById = async (user, orderId) => {
  const isAdmin = user.role === "ADMIN";
  const order = await Order.findOne({ _id: orderId, ...(!isAdmin && { user: user._id }) });
  if (!order) throw new AppError(404, "Order not found");
  // Admins also shop. Their own order follows the rules for customers.
  return order.user.equals(user._id) ? toPublicOrder(order) : toAdminOrder(await populateCustomer(order));
};

const listOrders = async (filter, { pageNumber, pageSize }, format, populate = []) => {
  const [orders, totalItems] = await Promise.all([
    Order.find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .skip((pageNumber - 1) * pageSize)
      .limit(pageSize)
      .populate(populate)
      .lean(),
    Order.countDocuments(filter),
  ]);
  return {
    content: orders.map(format),
    currentPage: pageNumber,
    totalPages: Math.ceil(totalItems / pageSize),
    totalItems,
  };
};

const userOrderHistory = (userId, { status, ...page }) =>
  listOrders({ user: userId, ...(status && { status: { $in: status } }) }, page, toPublicOrder);

const getAllOrders = async ({ status, paymentStatus, orderId, orderNumber, email, from, to, ...page }) => {
  const filter = {
    ...(status && { status }),
    ...(paymentStatus && { paymentStatus }),
    ...(orderId && { _id: orderId }),
    ...(orderNumber && { orderNumber }),
  };
  // An unknown email gives null, which matches no order.
  if (email) filter.user = (await User.exists({ email }))?._id ?? null;
  if (from || to) filter.createdAt = { ...(from && { $gte: from }), ...(to && { $lt: to }) };
  return listOrders(filter, page, toAdminOrder, { path: "user", select: CUSTOMER_FIELDS });
};

// As the shop sees it, also when the admin placed the order themself.
const findOrderForShop = async (orderId) => {
  const order = await Order.findById(orderId);
  if (!order) throw new AppError(404, "Order not found");
  return toAdminOrder(await populateCustomer(order));
};

// Such as { PLACED: 3, CONFIRMED: 0, ... }, so the shop sees what is waiting.
const countOrders = async () => {
  const groups = await Order.aggregate([{ $group: { _id: "$status", count: { $sum: 1 } } }]);
  const counts = Object.fromEntries(groups.map(({ _id, count }) => [_id, count]));
  return Object.fromEntries(ORDER_STATUSES.map((status) => [status, counts[status] ?? 0]));
};

// Changes the status only if the order still has one of the allowed statuses at that moment.
const moveOrder = async ({ filter, allowed, status, by, changes = {}, refusal, session = null }) => {
  const order = await Order.findOneAndUpdate(
    { ...filter, status: { $in: allowed } },
    { ...changes, status, $push: { statusHistory: statusEntry(status, by) } },
    { returnDocument: "after", runValidators: true, session }
  );
  if (order) return order;

  const current = await Order.findOne(filter).session(session);
  if (!current) throw new AppError(404, "Order not found");
  throw new AppError(409, refusal?.(current.status) ?? `An order that is ${current.status} cannot become ${status}`);
};

// What the cancelled order still needs. "checkAt" makes the server look at the payment, see payment.service.js.
const closePayment = (order) => {
  if (order?.paymentMethod !== "ONLINE") return { paymentStatus: "CANCELLED" };
  if (order.paymentStatus === "PAID") return { paymentStatus: "REFUND_PENDING", "payment.checkAt": new Date() };
  // The customer may be paying at this moment.
  const isAtGateway = Boolean(order.payment.gatewayOrderId);
  return {
    paymentStatus: "CANCELLED",
    "payment.checkAt": isAtGateway ? new Date(Date.now() + PAYMENT_GRACE_MS) : null,
  };
};

const cancel = ({ changes, ...move }) =>
  mongoose.connection.transaction(async (session) => {
    // If the order changes after this, the transaction starts again.
    const before = await Order.findOne(move.filter).session(session);
    const order = await moveOrder({
      ...move,
      changes: { ...changes, ...closePayment(before) },
      status: "CANCELLED",
      session,
    });
    if (before.status === "PENDING") await returnToCart(order.user, order.items, session);
    for (const item of order.items) await returnStock(item, session);
    return order;
  });

const cannotCancel = (status) =>
  ({
    CANCELLED: "This order is already cancelled",
    DELIVERED: "This order has been delivered and can no longer be cancelled",
  })[status] ?? "This order is already on its way and can no longer be cancelled";

const cancelOwnOrder = async (userId, orderId, reason) =>
  toPublicOrder(
    await cancel({
      filter: { _id: orderId, user: userId },
      allowed: CUSTOMER_CAN_CANCEL,
      by: userId,
      changes: { cancellation: { by: "CUSTOMER", reason } },
      refusal: cannotCancel,
    })
  );

const cancelByShop = async (adminId, orderId, reason) => {
  const order = await cancel({
    filter: { _id: orderId },
    allowed: SHOP_CAN_CANCEL,
    by: adminId,
    changes: { cancellation: { by: "SHOP", reason } },
  });
  return toAdminOrder(await populateCustomer(order));
};

// The customer did not pay in time.
const releaseUnpaidOrder = (orderId) =>
  cancel({
    filter: { _id: orderId },
    allowed: ["PENDING"],
    changes: { cancellation: { by: "SYSTEM", reason: "The payment was not completed in time" } },
  });

const advanceOrder = async (adminId, orderId, status, changes) => {
  const allowed = Object.keys(NEXT_STATUS).filter((previous) => NEXT_STATUS[previous] === status);
  const order = await moveOrder({ filter: { _id: orderId }, allowed, status, by: adminId, changes });
  return toAdminOrder(await populateCustomer(order));
};

const confirmOrder = (adminId, orderId) => advanceOrder(adminId, orderId, "CONFIRMED");
const shipOrder = (adminId, orderId, shipment) => advanceOrder(adminId, orderId, "SHIPPED", { shipment });
const sendOutForDelivery = (adminId, orderId) => advanceOrder(adminId, orderId, "OUT_FOR_DELIVERY");
// An online order is paid before, and cash is collected at the door. So a delivered order is always paid.
const deliverOrder = (adminId, orderId) =>
  advanceOrder(adminId, orderId, "DELIVERED", { deliveredAt: new Date(), paymentStatus: "PAID" });

const deleteOrder = (orderId) =>
  mongoose.connection.transaction(async (session) => {
    const order = await Order.findOneAndDelete(
      { _id: orderId, status: "CANCELLED", paymentStatus: "CANCELLED", "payment.checkAt": null },
      { session }
    );
    if (order) {
      const { user, requestKey } = order;
      if (requestKey) await ClosedRequest.create([{ user, requestKey }], { session });
      return;
    }
    if (await Order.exists({ _id: orderId }).session(session)) {
      throw new AppError(409, "Only cancelled orders that were never paid can be deleted, once their payment is checked");
    }
    throw new AppError(404, "Order not found");
  });

export {
  toPublicOrder,
  statusEntry,
  previewCheckout,
  createOrder,
  findOrderById,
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
