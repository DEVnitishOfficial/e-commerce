import { Router } from "express";
import {
  cancelCustomerOrder,
  creatingOrder,
  downloadInvoice,
  findOrder,
  orderHistory,
} from "../controller/order.controller.ts";
import { addReturn, getOptions, getOwnReturns, getReturnPreview } from "../controller/return.controller.ts";
import authenticate from "../middleware/authenticate.ts";
import validate from "../middleware/validate.ts";
import { cancelOwnOrderSchema, createOrderSchema, orderHistorySchema } from "../validation/order.schema.ts";
import { createReturnSchema, previewReturnSchema } from "../validation/return.schema.ts";

const router = Router();
router.use(authenticate);

router.post("/", validate({ body: createOrderSchema }, creatingOrder));
router.get("/user", validate({ query: orderHistorySchema }, orderHistory));
router.get("/:id", findOrder);
router.get("/:id/invoice", downloadInvoice);
router.put("/:id/cancel", validate({ body: cancelOwnOrderSchema }, cancelCustomerOrder));
router.get("/:id/returns", getOwnReturns);
router.post("/:id/returns", validate({ body: createReturnSchema }, addReturn));
router.get("/:id/returns/options", getOptions);
router.post("/:id/returns/preview", validate({ body: previewReturnSchema }, getReturnPreview));

export default router;
