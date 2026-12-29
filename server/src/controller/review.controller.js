import {
  deleteReview,
  getRatingSummary,
  listReviews,
  saveRating,
  saveReview,
} from "../services/review.service.js";
import asyncHandler from "../utils/asyncHandler.js";
import sendSuccess from "../utils/sendSuccess.js";

const createRatings = asyncHandler(async (req, res) => {
  const { isNew, rating } = await saveRating(req.user._id, req.body);
  sendSuccess(res, { status: isNew ? 201 : 200, message: isNew ? "Rating added" : "Rating updated", data: rating });
});

const getProductsRatings = asyncHandler(async (req, res) => {
  sendSuccess(res, { message: "Ratings fetched", data: await getRatingSummary(req.params.productId) });
});

const createReviews = asyncHandler(async (req, res) => {
  const { isNew, review } = await saveReview(req.user._id, req.body);
  sendSuccess(res, { status: isNew ? 201 : 200, message: isNew ? "Review added" : "Review updated", data: review });
});

const getAllReviews = asyncHandler(async (req, res) => {
  sendSuccess(res, { message: "Reviews fetched", data: await listReviews(req.params.productId, req.query) });
});

const removeReview = asyncHandler(async (req, res) => {
  await deleteReview(req.user, req.params.id);
  sendSuccess(res, { message: "Review deleted" });
});

export { createRatings, getProductsRatings, createReviews, getAllReviews, removeReview };
