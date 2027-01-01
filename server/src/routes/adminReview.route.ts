import { Router } from "express";
import { getReviewsForShop } from "../controller/review.controller.ts";
import authenticate from "../middleware/authenticate.ts";
import requireAdmin from "../middleware/requireAdmin.ts";
import validate from "../middleware/validate.ts";
import { shopReviewsQuery } from "../validation/review.schema.ts";

const router = Router();
router.use(authenticate, requireAdmin);

router.get("/", validate({ query: shopReviewsQuery }, getReviewsForShop));

export default router;
