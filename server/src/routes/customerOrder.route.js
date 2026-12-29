import { Router } from "express";
import { cancelOwnOrder, creatingOrder, findOrder, orderHistory } from "../controller/order.controller.js";
import authenticate from "../middleware/authenticate.js";
import validate from "../middleware/validate.js";
import { createOrderSchema, orderHistorySchema } from "../validation/order.schema.js";

const router = Router();
router.use(authenticate);

router.post("/", validate({ body: createOrderSchema }), creatingOrder);
router.get("/user", validate({ query: orderHistorySchema }), orderHistory);
router.get("/:id", findOrder);
router.put("/:id/cancel", cancelOwnOrder);

export default router;
