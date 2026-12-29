import {
  cancelOrder,
  createOrder,
  findOrderById,
  previewCheckout,
  userOrderHistory,
} from "../services/orderService.js";
import asyncHandler from "../utils/asyncHandler.js";
import sendSuccess from "../utils/sendSuccess.js";

const checkoutPreview = asyncHandler(async (req, res) => {
  sendSuccess(res, { message: "Checkout preview", data: await previewCheckout(req.user._id, req.body) });
});

const creatingOrder = asyncHandler(async (req, res) => {
  const order = await createOrder(req.user._id, req.body);
  sendSuccess(res, { status: 201, message: "Order placed", data: order });
});

const findOrder = asyncHandler(async (req, res) => {
  sendSuccess(res, { message: "Order fetched", data: await findOrderById(req.user, req.params.id) });
});

const orderHistory = asyncHandler(async (req, res) => {
  const orders = await userOrderHistory(req.user._id, req.query);
  sendSuccess(res, { message: "Order history fetched", data: orders });
});

const cancelOwnOrder = asyncHandler(async (req, res) => {
  sendSuccess(res, { message: "Order cancelled", data: await cancelOrder(req.user, req.params.id) });
});

export { checkoutPreview, creatingOrder, findOrder, orderHistory, cancelOwnOrder };
