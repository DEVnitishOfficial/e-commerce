import { Router } from "express";
import authenticate from "../middleware/authenticate.js";
import requireAdmin from "../middleware/requireAdmin.js";
import validate from "../middleware/validate.js";
import { adminOrderListSchema, cancelByShopSchema, shipOrderSchema } from "../validation/order.schema.js";
import {
  cancelOrders,
  confirmOrders,
  deleteOrders,
  deliverOrders,
  getAllOrder,
  outForDeliveryOrders,
  shipOrders,
} from "../controller/adminOrder.controller.js";

const router = Router();
router.use(authenticate, requireAdmin);

router.get("/", validate({ query: adminOrderListSchema }), getAllOrder);
router.put("/:orderId/confirmed", confirmOrders);
router.put("/:orderId/ship", validate({ body: shipOrderSchema }), shipOrders);
router.put("/:orderId/out-for-delivery", outForDeliveryOrders);
router.put("/:orderId/deliver", deliverOrders);
router.put("/:orderId/cancel", validate({ body: cancelByShopSchema }), cancelOrders);
router.delete("/:orderId/delete", deleteOrders);

export default router;
