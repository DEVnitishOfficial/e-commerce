import { Router } from "express";
import authenticate from "../middleware/authenticate.js";
import requireAdmin from "../middleware/requireAdmin.js";
import {
  cancelOrders,
  confirmOrders,
  deleteOrders,
  deliverOrders,
  getAllOrder,
  shipOrders,
} from "../controller/adminOrder.controller.js";

const router = Router();
router.use(authenticate, requireAdmin);

router.get("/", getAllOrder);
router.put("/:orderId/confirmed", confirmOrders);
router.put("/:orderId/ship", shipOrders);
router.put("/:orderId/deliver", deliverOrders);
router.put("/:orderId/cancel", cancelOrders);
router.delete("/:orderId/delete", deleteOrders);

export default router;
