import { currentUser } from "../middleware/authenticate.ts";
import {
  deleteReview,
  getOwnReview,
  getRatingSummary,
  listReviews,
  listReviewsForShop,
  saveOwnReview,
  saveRating,
  saveReview,
} from "../services/review.service.ts";
import asyncHandler from "../utils/asyncHandler.ts";
import sendSuccess from "../utils/sendSuccess.ts";
import type { ApiRequest, WithId, WithProductId } from "../utils/types.ts";
import type { NewRating, NewReview, OwnReview, ReviewQuery, ShopReviewQuery } from "../validation/review.schema.ts";

const createRatings = asyncHandler(async (req: ApiRequest<unknown, NewRating>, res) => {
  const { isNew, rating } = await saveRating(currentUser(req)._id, req.body);
  sendSuccess(res, { status: isNew ? 201 : 200, message: isNew ? "Rating added" : "Rating updated", data: rating });
});

const getProductsRatings = asyncHandler(async (req: ApiRequest<WithProductId>, res) => {
  sendSuccess(res, { message: "Ratings fetched", data: await getRatingSummary(req.params.productId) });
});

const createReviews = asyncHandler(async (req: ApiRequest<unknown, NewReview>, res) => {
  const { isNew, review } = await saveReview(currentUser(req)._id, req.body);
  sendSuccess(res, { status: isNew ? 201 : 200, message: isNew ? "Review added" : "Review updated", data: review });
});

const getMyReview = asyncHandler(async (req: ApiRequest<WithProductId>, res) => {
  sendSuccess(res, { message: "Your review fetched", data: await getOwnReview(currentUser(req)._id, req.params.productId) });
});

const saveMyReview = asyncHandler(async (req: ApiRequest<WithProductId, OwnReview>, res) => {
  sendSuccess(res, {
    message: "Your review is saved",
    data: await saveOwnReview(currentUser(req)._id, req.params.productId, req.body),
  });
});

const getAllReviews = asyncHandler(async (req: ApiRequest<WithProductId, unknown, ReviewQuery>, res) => {
  sendSuccess(res, { message: "Reviews fetched", data: await listReviews(req.params.productId, req.query) });
});

const getReviewsForShop = asyncHandler(async (req: ApiRequest<unknown, unknown, ShopReviewQuery>, res) => {
  sendSuccess(res, { message: "Reviews fetched", data: await listReviewsForShop(req.query) });
});

const removeReview = asyncHandler(async (req: ApiRequest<WithId>, res) => {
  await deleteReview(currentUser(req), req.params.id);
  sendSuccess(res, { message: "Review deleted" });
});

export {
  createRatings,
  getProductsRatings,
  createReviews,
  getMyReview,
  saveMyReview,
  getAllReviews,
  getReviewsForShop,
  removeReview,
};
