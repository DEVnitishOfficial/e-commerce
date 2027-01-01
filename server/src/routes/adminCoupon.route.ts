import { Router } from "express";
import {
  addCoupon,
  changeCoupon,
  getCoupons,
  getOneCoupon,
  removeCouponForGood,
} from "../controller/coupon.controller.ts";
import authenticate from "../middleware/authenticate.ts";
import requireAdmin from "../middleware/requireAdmin.ts";
import validate from "../middleware/validate.ts";
import { paginationSchema } from "../validation/common.ts";
import { createCouponSchema, updateCouponSchema } from "../validation/coupon.schema.ts";

const router = Router();
router.use(authenticate, requireAdmin);

router.get("/", validate({ query: paginationSchema }, getCoupons));
router.get("/:id", getOneCoupon);
router.post("/", validate({ body: createCouponSchema }, addCoupon));
router.put("/:id", validate({ body: updateCouponSchema }, changeCoupon));
router.delete("/:id", removeCouponForGood);

export default router;
