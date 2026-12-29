import { createOrder, findOrderById, userOrderHistory } from "../services/orderService.js";
import asyncHandler from "../utils/asyncHandler.js";
import sendSuccess from "../utils/sendSuccess.js";

const creatingOrder = asyncHandler(async (req, res) => {
  const order = await createOrder(req.user, req.body);
  sendSuccess(res, { status: 201, message: "Order created", data: order });
});

const findOrder = asyncHandler(async (req, res) => {
  sendSuccess(res, { message: "Order fetched", data: await findOrderById(req.params.id) });
});

const orderHistory = asyncHandler(async (req, res) => {
  sendSuccess(res, { message: "Order history fetched", data: await userOrderHistory(req.user._id) });
});

export { creatingOrder, findOrder, orderHistory };
