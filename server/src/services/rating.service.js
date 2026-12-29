import Rating from "../models/rating.model.js";
import { findProductById } from "./product.service.js";

const createRating = async ({ productId, rating }, user) => {
  const product = await findProductById(productId);
  return Rating.create({ product: product._id, user: user._id, rating });
};

const getProductsRating = (productId) => Rating.find({ product: productId });

export { createRating, getProductsRating };
