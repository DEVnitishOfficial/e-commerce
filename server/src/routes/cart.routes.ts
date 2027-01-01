import { Router } from "express";
import { addCartItems, emptyCart, findUserCarts, joinCart, previewVisitorBag } from "../controller/cart.controller.ts";
import { getBagOffers, putCoupon, takeOffCoupon } from "../controller/coupon.controller.ts";
import authenticate from "../middleware/authenticate.ts";
import { couponLimiter } from "../middleware/rateLimit.ts";
import validate from "../middleware/validate.ts";
import { addCartItemSchema, joinBagSchema, visitorBagSchema } from "../validation/cart.schema.ts";
import { applyCouponSchema } from "../validation/coupon.schema.ts";

const router = Router();
// Before the login check, because a visitor has a bag too.
router.post("/preview", validate({ body: visitorBagSchema }, previewVisitorBag));
router.use(authenticate);

router.get("/", findUserCarts);
router.post("/join", validate({ body: joinBagSchema }, joinCart));
router.put("/add", validate({ body: addCartItemSchema }, addCartItems));
router.delete("/", emptyCart);
router.get("/offers", getBagOffers);
router.put("/coupon", couponLimiter, validate({ body: applyCouponSchema }, putCoupon));
router.delete("/coupon", takeOffCoupon);

export default router;
