import { createRating, getProductsRating } from "../services/rating.service.js";
import asyncHandler from "../utils/asyncHandler.js";
import sendSuccess from "../utils/sendSuccess.js";

const createRatings = asyncHandler(async (req, res) => {
  const rating = await createRating(req.body, req.user);
  sendSuccess(res, { status: 201, message: "Rating created", data: rating });
});

const getProductsRatings = asyncHandler(async (req, res) => {
  sendSuccess(res, { message: "Ratings fetched", data: await getProductsRating(req.params.productId) });
});

export { createRatings, getProductsRatings };
