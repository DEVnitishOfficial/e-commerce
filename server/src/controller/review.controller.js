import { createReview, getAllReview } from "../services/review.service.js";
import asyncHandler from "../utils/asyncHandler.js";
import sendSuccess from "../utils/sendSuccess.js";

const createReviews = asyncHandler(async (req, res) => {
  const review = await createReview(req.body, req.user);
  sendSuccess(res, { status: 201, message: "Review created", data: review });
});

const getAllReviews = asyncHandler(async (req, res) => {
  sendSuccess(res, { message: "Reviews fetched", data: await getAllReview(req.params.productId) });
});

export { createReviews, getAllReviews };
