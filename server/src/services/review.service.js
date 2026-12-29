import Review from "../models/review.model.js";
import { findProductById } from "./product.service.js";

const createReview = async ({ productId, review }, user) => {
  const product = await findProductById(productId);
  return Review.create({ product: product._id, user: user._id, review });
};

const getAllReview = async (productId) => {
  await findProductById(productId);
  return Review.find({ product: productId }).populate("user", "firstName lastName");
};

export { createReview, getAllReview };
