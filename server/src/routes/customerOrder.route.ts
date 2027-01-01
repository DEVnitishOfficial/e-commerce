import { Router } from "express";
import {
  cancelCustomerOrder,
  creatingOrder,
  findOrder,
  orderHistory,
} from "../controller/order.controller.ts";
import authenticate from "../middleware/authenticate.ts";
import validate from "../middleware/validate.ts";
import { cancelOwnOrderSchema, createOrderSchema, orderHistorySchema } from "../validation/order.schema.ts";

const router = Router();
router.use(authenticate);

router.post("/", validate({ body: createOrderSchema }, creatingOrder));
router.get("/user", validate({ query: orderHistorySchema }, orderHistory));
router.get("/:id", findOrder);
router.put("/:id/cancel", validate({ body: cancelOwnOrderSchema }, cancelCustomerOrder));

export default router;
