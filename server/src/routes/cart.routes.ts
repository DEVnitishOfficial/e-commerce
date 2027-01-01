import { Router } from "express";
import { addCartItems, emptyCart, findUserCarts } from "../controller/cart.controller.ts";
import { getBagOffers, putCoupon, takeOffCoupon } from "../controller/coupon.controller.ts";
import authenticate from "../middleware/authenticate.ts";
import { couponLimiter } from "../middleware/rateLimit.ts";
import validate from "../middleware/validate.ts";
import { addCartItemSchema } from "../validation/cart.schema.ts";
import { applyCouponSchema } from "../validation/coupon.schema.ts";

const router = Router();
router.use(authenticate);

router.get("/", findUserCarts);
router.put("/add", validate({ body: addCartItemSchema }, addCartItems));
router.delete("/", emptyCart);
router.get("/offers", getBagOffers);
router.put("/coupon", couponLimiter, validate({ body: applyCouponSchema }, putCoupon));
router.delete("/coupon", takeOffCoupon);

export default router;
