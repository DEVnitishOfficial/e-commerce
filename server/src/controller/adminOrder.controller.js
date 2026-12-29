import {
  cancelOrder,
  confirmOrder,
  deleteOrder,
  deliverOrder,
  getAllOrders,
  shipOrder,
} from "../services/orderService.js";
import asyncHandler from "../utils/asyncHandler.js";
import sendSuccess from "../utils/sendSuccess.js";

const getAllOrder = asyncHandler(async (req, res) => {
  sendSuccess(res, { message: "Orders fetched", data: await getAllOrders() });
});

const orderAction = (action, message) =>
  asyncHandler(async (req, res) => {
    sendSuccess(res, { message, data: await action(req.params.orderId) });
  });

const confirmOrders = orderAction(confirmOrder, "Order confirmed");
const shipOrders = orderAction(shipOrder, "Order shipped");
const deliverOrders = orderAction(deliverOrder, "Order delivered");
const cancelOrders = orderAction(cancelOrder, "Order cancelled");
const deleteOrders = orderAction(deleteOrder, "Order deleted");

export { getAllOrder, shipOrders, confirmOrders, deliverOrders, cancelOrders, deleteOrders };
