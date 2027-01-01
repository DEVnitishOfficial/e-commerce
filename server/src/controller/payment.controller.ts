import { currentUser } from "../middleware/authenticate.ts";
import { handleWebhook, startPayment, verifyPayment } from "../services/payment.service.ts";
import asyncHandler from "../utils/asyncHandler.ts";
import sendSuccess from "../utils/sendSuccess.ts";
import type { ApiRequest, WithId } from "../utils/types.ts";
import type { PaymentProof } from "../validation/payment.schema.ts";

const startOrderPayment = asyncHandler(async (req: ApiRequest<WithId>, res) => {
  sendSuccess(res, { message: "Payment ready", data: await startPayment(currentUser(req)._id, req.params.id) });
});

const verifyOrderPayment = asyncHandler(async (req: ApiRequest<unknown, PaymentProof>, res) => {
  sendSuccess(res, { message: "Payment checked", data: await verifyPayment(currentUser(req)._id, req.body) });
});

const receiveWebhook = asyncHandler(async (req, res) => {
  await handleWebhook(req.body, req.get("x-razorpay-signature") ?? "");
  sendSuccess(res, { message: "Received" });
});

export { startOrderPayment, verifyOrderPayment, receiveWebhook };
