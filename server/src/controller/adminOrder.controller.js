import {
  cancelByShop,
  confirmOrder,
  countOrders,
  deleteOrder,
  deliverOrder,
  findOrderForShop,
  getAllOrders,
  sendOutForDelivery,
  shipOrder,
} from "../services/order.service.ts";
import asyncHandler from "../utils/asyncHandler.ts";
import sendSuccess from "../utils/sendSuccess.ts";

const getAllOrder = asyncHandler(async (req, res) => {
  sendSuccess(res, { message: "Orders fetched", data: await getAllOrders(req.query) });
});

const getOrderCounts = asyncHandler(async (req, res) => {
  sendSuccess(res, { message: "Orders counted", data: await countOrders() });
});

const getOrder = asyncHandler(async (req, res) => {
  sendSuccess(res, { message: "Order fetched", data: await findOrderForShop(req.params.orderId) });
});

const confirmOrders = asyncHandler(async (req, res) => {
  sendSuccess(res, { message: "Order confirmed", data: await confirmOrder(req.user._id, req.params.orderId) });
});

const shipOrders = asyncHandler(async (req, res) => {
  const order = await shipOrder(req.user._id, req.params.orderId, req.body);
  sendSuccess(res, { message: "Order shipped", data: order });
});

const outForDeliveryOrders = asyncHandler(async (req, res) => {
  const order = await sendOutForDelivery(req.user._id, req.params.orderId);
  sendSuccess(res, { message: "Order is out for delivery", data: order });
});

const deliverOrders = asyncHandler(async (req, res) => {
  sendSuccess(res, { message: "Order delivered", data: await deliverOrder(req.user._id, req.params.orderId) });
});

const cancelOrders = asyncHandler(async (req, res) => {
  const order = await cancelByShop(req.user._id, req.params.orderId, req.body.reason);
  sendSuccess(res, { message: "Order cancelled", data: order });
});

const deleteOrders = asyncHandler(async (req, res) => {
  await deleteOrder(req.params.orderId);
  sendSuccess(res, { message: "Order deleted" });
});

export {
  getAllOrder,
  getOrderCounts,
  getOrder,
  confirmOrders,
  shipOrders,
  outForDeliveryOrders,
  deliverOrders,
  cancelOrders,
  deleteOrders,
};
