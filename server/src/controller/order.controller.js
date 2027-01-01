import {
  cancelOwnOrder,
  createOrder,
  findOrderById,
  previewCheckout,
  userOrderHistory,
} from "../services/order.service.ts";
import asyncHandler from "../utils/asyncHandler.ts";
import sendSuccess from "../utils/sendSuccess.ts";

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

const cancelCustomerOrder = asyncHandler(async (req, res) => {
  const order = await cancelOwnOrder(req.user._id, req.params.id, req.body.reason);
  sendSuccess(res, { message: "Order cancelled", data: order });
});

export { checkoutPreview, creatingOrder, findOrder, orderHistory, cancelCustomerOrder };
