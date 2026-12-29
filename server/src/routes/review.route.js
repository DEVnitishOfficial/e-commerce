import { Router } from "express";
import { createReviews, getAllReviews, removeReview } from "../controller/review.controller.js";
import authenticate from "../middleware/authenticate.js";
import validate from "../middleware/validate.js";
import { paginationSchema } from "../validation/common.js";
import { reviewSchema } from "../validation/review.schema.js";

const router = Router();

router.post("/create", authenticate, validate({ body: reviewSchema }), createReviews);
router.get("/product/:productId", validate({ query: paginationSchema }), getAllReviews);
router.delete("/:id", authenticate, removeReview);

export default router;
