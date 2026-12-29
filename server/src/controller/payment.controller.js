import { createPaymentLink, updatePaymentInfo } from "../services/payment.service.js";
import asyncHandler from "../utils/asyncHandler.js";
import sendSuccess from "../utils/sendSuccess.js";

const paymentLinkCreate = asyncHandler(async (req, res) => {
  sendSuccess(res, { message: "Payment link created", data: await createPaymentLink(req.params.id) });
});

const paymentInfoUpdate = asyncHandler(async (req, res) => {
  await updatePaymentInfo(req.query);
  sendSuccess(res, { message: "Payment information updated" });
});

export { paymentLinkCreate, paymentInfoUpdate };
