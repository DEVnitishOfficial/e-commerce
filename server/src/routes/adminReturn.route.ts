import { Router } from "express";
import {
  approve,
  deliver,
  getReturn,
  getReturnCounts,
  getReturns,
  receive,
  recordRefundByHand,
  reject,
  ship,
} from "../controller/return.controller.ts";
import authenticate from "../middleware/authenticate.ts";
import requireAdmin from "../middleware/requireAdmin.ts";
import validate from "../middleware/validate.ts";
import { shipOrderSchema } from "../validation/order.schema.ts";
import {
  adminReturnListSchema,
  approveReturnSchema,
  receiveReturnSchema,
  refundByHandSchema,
  rejectReturnSchema,
} from "../validation/return.schema.ts";

const router = Router();
router.use(authenticate, requireAdmin);

router.get("/", validate({ query: adminReturnListSchema }, getReturns));
// Before "/:id", which would take "counts" for an id.
router.get("/counts", getReturnCounts);
router.get("/:id", getReturn);
router.put("/:id/approve", validate({ body: approveReturnSchema }, approve));
router.put("/:id/reject", validate({ body: rejectReturnSchema }, reject));
router.put("/:id/receive", validate({ body: receiveReturnSchema }, receive));
router.put("/:id/refund", validate({ body: refundByHandSchema }, recordRefundByHand));
router.put("/:id/ship", validate({ body: shipOrderSchema }, ship));
router.put("/:id/deliver", deliver);

export default router;
