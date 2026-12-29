import { advanceOrder, cancelOrder, deleteOrder, getAllOrders } from "../services/orderService.js";
import asyncHandler from "../utils/asyncHandler.js";
import sendSuccess from "../utils/sendSuccess.js";

const getAllOrder = asyncHandler(async (req, res) => {
  sendSuccess(res, { message: "Orders fetched", data: await getAllOrders(req.query) });
});

const advanceTo = (status, message) =>
  asyncHandler(async (req, res) => {
    sendSuccess(res, { message, data: await advanceOrder(req.params.orderId, status) });
  });

const confirmOrders = advanceTo("CONFIRMED", "Order confirmed");
const shipOrders = advanceTo("SHIPPED", "Order shipped");
const deliverOrders = advanceTo("DELIVERED", "Order delivered");

const cancelOrders = asyncHandler(async (req, res) => {
  sendSuccess(res, { message: "Order cancelled", data: await cancelOrder(req.user, req.params.orderId) });
});

const deleteOrders = asyncHandler(async (req, res) => {
  await deleteOrder(req.params.orderId);
  sendSuccess(res, { message: "Order deleted" });
});

export { getAllOrder, shipOrders, confirmOrders, deliverOrders, cancelOrders, deleteOrders };
