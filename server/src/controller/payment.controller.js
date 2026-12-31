import { handleWebhook, startPayment, verifyPayment } from "../services/payment.service.js";
import asyncHandler from "../utils/asyncHandler.js";
import sendSuccess from "../utils/sendSuccess.js";

const startOrderPayment = asyncHandler(async (req, res) => {
  sendSuccess(res, { message: "Payment ready", data: await startPayment(req.user._id, req.params.id) });
});

const verifyOrderPayment = asyncHandler(async (req, res) => {
  sendSuccess(res, { message: "Payment checked", data: await verifyPayment(req.user._id, req.body) });
});

const receiveWebhook = asyncHandler(async (req, res) => {
  await handleWebhook(req.body, req.get("x-razorpay-signature") ?? "");
  sendSuccess(res, { message: "Received" });
});

export { startOrderPayment, verifyOrderPayment, receiveWebhook };
