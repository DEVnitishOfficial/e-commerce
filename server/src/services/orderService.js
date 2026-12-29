import mongoose from "mongoose";
import Order from "../models/order.model.js";
import Product from "../models/product.model.js";
import AppError from "../utils/AppError.js";
import { addressDetails, findDefaultAddress, findOwnAddress } from "./address.service.js";
import { loadCart, priceCart } from "./cart.service.js";

const PAYMENT_METHODS = ["COD"];
const CANCELLABLE = ["PLACED", "CONFIRMED"];
// Each status can only be reached from the one before it.
const PREVIOUS_STATUS = { CONFIRMED: "PLACED", SHIPPED: "CONFIRMED", DELIVERED: "SHIPPED" };

const toPublicOrder = (order) => ({
  _id: order._id,
  status: order.status,
  statusHistory: order.statusHistory,
  items: order.items,
  shippingAddress: order.shippingAddress,
  totalItems: order.totalItems,
  totalPrice: order.totalPrice,
  totalDiscountedPrice: order.totalDiscountedPrice,
  discount: order.discount,
  paymentMethod: order.paymentMethod,
  paymentStatus: order.paymentStatus,
  canCancel: CANCELLABLE.includes(order.status),
  createdAt: order.createdAt,
});

const statusEntry = (status) => ({ status, at: new Date() });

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
    paymentMethods: PAYMENT_METHODS,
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

// Saving the order, taking the stock and emptying the cart all happen, or none of them does.
// Sending the request twice is safe: the second one finds an empty cart.
const createOrder = (userId, { addressId, paymentMethod, expectedTotal }) =>
  mongoose.connection.transaction(async (session) => {
    const cart = await loadCart(userId, session);
    const priced = await priceCart(cart, session);
    if (!priced.items.length) throw new AppError(409, "Your cart is empty");
    if (!priced.canCheckout) {
      throw new AppError(409, "Some items in your cart cannot be bought right now. Please check your cart");
    }
    if (priced.totalDiscountedPrice !== expectedTotal) {
      throw new AppError(409, "The price of your cart has changed. Please check the new total");
    }
    const address = await findOwnAddress(userId, addressId, session);

    // One at a time: a transaction does not support parallel operations.
    for (const item of priced.items) await takeStock(item, session);

    const [order] = await Order.create(
      [
        {
          user: userId,
          items: priced.items.map(toOrderItem),
          shippingAddress: addressDetails(address),
          totalItems: priced.totalItems,
          totalPrice: priced.totalPrice,
          totalDiscountedPrice: priced.totalDiscountedPrice,
          discount: priced.discount,
          paymentMethod,
          status: "PLACED",
          statusHistory: [statusEntry("PLACED")],
        },
      ],
      { session }
    );

    cart.items = [];
    await cart.save({ session });
    return toPublicOrder(order);
  });

// The owner is part of the query. Another customer's order is reported as missing.
const visibleTo = (user) => (user.role === "ADMIN" ? {} : { user: user._id });

const findOrderById = async (user, orderId) => {
  const order = await Order.findOne({ _id: orderId, ...visibleTo(user) });
  if (!order) throw new AppError(404, "Order not found");
  return toPublicOrder(order);
};

const listOrders = async (filter, { pageNumber, pageSize }) => {
  const [orders, totalItems] = await Promise.all([
    Order.find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .skip((pageNumber - 1) * pageSize)
      .limit(pageSize)
      .lean(),
    Order.countDocuments(filter),
  ]);
  return {
    content: orders.map(toPublicOrder),
    currentPage: pageNumber,
    totalPages: Math.ceil(totalItems / pageSize),
    totalItems,
  };
};

const userOrderHistory = (userId, { status, ...page }) =>
  listOrders({ user: userId, ...(status && { status }) }, page);

const getAllOrders = (page) => listOrders({}, page);

// Changes the status only if the order still has one of the allowed statuses at that moment.
const moveOrder = async (filter, allowed, status, changes = {}, session = null) => {
  const order = await Order.findOneAndUpdate(
    { ...filter, status: { $in: allowed } },
    { status, ...changes, $push: { statusHistory: statusEntry(status) } },
    { returnDocument: "after", session }
  );
  if (order) return order;

  const current = await Order.findOne(filter).session(session);
  if (!current) throw new AppError(404, "Order not found");
  throw new AppError(409, `An order that is ${current.status} cannot become ${status}`);
};

const cancelOrder = (user, orderId) =>
  mongoose.connection.transaction(async (session) => {
    const filter = { _id: orderId, ...visibleTo(user) };
    const order = await moveOrder(filter, CANCELLABLE, "CANCELLED", { paymentStatus: "CANCELLED" }, session);
    for (const item of order.items) await returnStock(item, session);
    return toPublicOrder(order);
  });

const advanceOrder = async (orderId, status) =>
  toPublicOrder(await moveOrder({ _id: orderId }, [PREVIOUS_STATUS[status]], status));

const deleteOrder = async (orderId) => {
  const order = await Order.findOneAndDelete({ _id: orderId, status: "CANCELLED", paymentStatus: "CANCELLED" });
  if (order) return;
  if (await Order.exists({ _id: orderId })) {
    throw new AppError(409, "Only cancelled orders that were never paid can be deleted");
  }
  throw new AppError(404, "Order not found");
};

export {
  PAYMENT_METHODS,
  previewCheckout,
  createOrder,
  findOrderById,
  userOrderHistory,
  getAllOrders,
  cancelOrder,
  advanceOrder,
  deleteOrder,
};
