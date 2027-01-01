import { Router } from "express";
import { startOrderPayment, verifyOrderPayment } from "../controller/payment.controller.js";
import authenticate from "../middleware/authenticate.js";
import validate from "../middleware/validate.js";
import { verifyPaymentSchema } from "../validation/payment.schema.ts";

const router = Router();
router.use(authenticate);

// Before "/:id", which would take "verify" for an id.
router.post("/verify", validate({ body: verifyPaymentSchema }), verifyOrderPayment);
router.post("/:id", startOrderPayment);

export default router;
