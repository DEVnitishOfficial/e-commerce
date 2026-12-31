import { Router } from "express";
import { getReviewsForShop } from "../controller/review.controller.js";
import authenticate from "../middleware/authenticate.js";
import requireAdmin from "../middleware/requireAdmin.js";
import validate from "../middleware/validate.js";
import { shopReviewsQuery } from "../validation/review.schema.js";

const router = Router();
router.use(authenticate, requireAdmin);

router.get("/", validate({ query: shopReviewsQuery }), getReviewsForShop);

export default router;
