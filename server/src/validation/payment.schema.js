import { z } from "zod";
import { objectId } from "./common.js";

const verifyPaymentSchema = z.object({
  orderId: objectId,
  paymentId: z.string().regex(/^pay_[A-Za-z0-9]{1,40}$/, "must be a Razorpay payment id"),
  signature: z.string().regex(/^[0-9a-f]{64}$/, "must be a Razorpay signature"),
});

export { verifyPaymentSchema };
