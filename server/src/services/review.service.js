import mongoose from "mongoose";
import Order from "../models/order.model.js";
import Product from "../models/product.model.js";
import Review from "../models/review.model.js";
import AppError from "../utils/AppError.js";
import { averageOf, findProductById } from "./product.service.js";

// Only real buyers may give an opinion. This keeps out most fake reviews.
const checkBuyer = async (userId, productId) => {
  await findProductById(productId);
  if (!(await Order.exists({ user: userId, status: "DELIVERED", "items.product": productId }))) {
    throw new AppError(403, "You can rate and review this product after it has been delivered to you");
  }
};

// Saves the customer's rating. Rating again replaces the earlier one.
const saveRating = async (userId, { productId, rating }) => {
  await checkBuyer(userId, productId);

  return mongoose.connection.transaction(async (session) => {
    const before = await Review.findOneAndUpdate(
      { user: userId, product: productId },
      { rating },
      { upsert: true, returnDocument: "before", session }
    );
    const isNew = !before?.rating;
    // The product keeps the sum and the count, so product lists can show ratings without extra queries.
    await Product.updateOne(
      { _id: productId },
      { $inc: { ratingTotal: rating - (before?.rating ?? 0), ratingCount: isNew ? 1 : 0 } },
      { session }
    );
    return { isNew, rating: { product: productId, rating } };
  });
};

const saveReview = async (userId, { productId, review }) => {
  await checkBuyer(userId, productId);

  // The transaction makes a second click at the same moment wait and update, instead of failing.
  return mongoose.connection.transaction(async (session) => {
    const before = await Review.findOneAndUpdate(
      { user: userId, product: productId },
      { review, reviewedAt: new Date() },
      { upsert: true, returnDocument: "before", session }
    );
    const saved = await Review.findOne({ user: userId, product: productId })
      .populate("user", "firstName lastName")
      .session(session);
    return { isNew: !before?.review, review: toPublicReview(saved) };
  });
};

// Reviews are public, so only the first name and one initial are shown, such as "Asha R."
const toPublicReview = ({ _id, user, rating, review, reviewedAt }) => ({
  _id,
  name: user ? `${user.firstName} ${user.lastName.charAt(0)}.` : "Customer",
  rating: rating ?? null,
  review,
  reviewedAt,
});

const listReviews = async (productId, { pageNumber, pageSize }) => {
  await findProductById(productId);
  const filter = { product: productId, review: { $type: "string" } };
  const [reviews, totalItems] = await Promise.all([
    Review.find(filter)
      .sort({ reviewedAt: -1, _id: -1 })
      .skip((pageNumber - 1) * pageSize)
      .limit(pageSize)
      .populate("user", "firstName lastName")
      .lean(),
    Review.countDocuments(filter),
  ]);
  return {
    content: reviews.map(toPublicReview),
    currentPage: pageNumber,
    totalPages: Math.ceil(totalItems / pageSize),
    totalItems,
  };
};

const getRatingSummary = async (productId) => {
  const product = await findProductById(productId);
  const groups = await Review.aggregate([
    { $match: { product: product._id, rating: { $gte: 1 } } },
    { $group: { _id: "$rating", count: { $sum: 1 } } },
  ]);

  const breakdown = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  let total = 0;
  let ratingCount = 0;
  for (const { _id: stars, count } of groups) {
    breakdown[stars] = count;
    total += stars * count;
    ratingCount += count;
  }
  return { averageRating: averageOf(total, ratingCount), ratingCount, breakdown };
};

// Removes the text only. The rating stays, so an unfair deletion cannot change the average.
const deleteReview = async (user, reviewId) => {
  const { modifiedCount } = await Review.updateOne(
    { _id: reviewId, review: { $type: "string" }, ...(user.role !== "ADMIN" && { user: user._id }) },
    { $unset: { review: 1, reviewedAt: 1 } }
  );
  if (!modifiedCount) throw new AppError(404, "Review not found");
};

export { saveRating, saveReview, listReviews, getRatingSummary, deleteReview };
