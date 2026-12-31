import { Router } from "express";
import {
  createReviews,
  getAllReviews,
  getMyReview,
  removeReview,
  saveMyReview,
} from "../controller/review.controller.js";
import authenticate from "../middleware/authenticate.js";
import validate from "../middleware/validate.js";
import { ownReviewSchema, productParams, reviewListQuery, reviewSchema } from "../validation/review.schema.js";

const router = Router();

router.post("/create", authenticate, validate({ body: reviewSchema }), createReviews);
router.get("/mine/:productId", authenticate, validate({ params: productParams }), getMyReview);
router.put("/mine/:productId", authenticate, validate({ params: productParams, body: ownReviewSchema }), saveMyReview);
router.get("/product/:productId", validate({ query: reviewListQuery }), getAllReviews);
router.delete("/:id", authenticate, removeReview);

export default router;
