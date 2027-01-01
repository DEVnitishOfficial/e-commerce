import mongoose, { type QueryFilter, type Types } from "mongoose";
import Order from "../models/order.model.ts";
import Product from "../models/product.model.ts";
import Review, { type Review as ReviewFields, type Stars } from "../models/review.model.ts";
import type { UserDocument } from "../models/user.model.ts";
import AppError from "../utils/AppError.ts";
import { skipTo, toPage } from "../utils/page.ts";
import type { Id } from "../utils/types.ts";
import type { PageRequest } from "../validation/common.ts";
import type { NewRating, NewReview, OwnReview, ReviewQuery, ShopReviewQuery } from "../validation/review.schema.ts";
import { averageOf, findProductById } from "./product.service.ts";

/** Null when the account was deleted. */
type Author = { firstName: string; lastName: string } | null;
type Customer = (NonNullable<Author> & { _id: Types.ObjectId; email: string }) | null;
type ReviewedProduct = { _id: Types.ObjectId; title: string; imageUrl: string } | null;
/** What a review with a text always has. */
type Text = { review: string; reviewedAt: Date };
type WrittenReview = Pick<ReviewFields, "rating"> & Text & { _id: Types.ObjectId };

const toStars = (rating: number | null | undefined) => (rating ?? null) as Stars | null;

// Only real buyers may give an opinion. This keeps out most fake reviews.
const hasReceived = async (userId: Id, productId: Id) =>
  Boolean(await Order.exists({ user: userId, status: "DELIVERED", "items.product": productId }));

const checkBuyer = async (userId: Id, productId: Id) => {
  await findProductById(productId);
  if (!(await hasReceived(userId, productId))) {
    throw new AppError(403, "You can rate and review this product after it has been delivered to you");
  }
};

// Saves a rating, a text or both. What is not given stays as it was, and a null text is removed.
// The transaction makes a second click at the same moment wait and update, instead of failing.
const save = async (userId: Id, productId: Id, { rating, review }: Partial<OwnReview>) => {
  await checkBuyer(userId, productId);

  return mongoose.connection.transaction(async (session) => {
    const before = await Review.findOneAndUpdate(
      { user: userId, product: productId },
      {
        $set: { ...(rating && { rating }), ...(review && { review, reviewedAt: new Date() }) },
        ...(review === null && { $unset: { review: 1, reviewedAt: 1 } }),
      },
      { upsert: true, returnDocument: "before", session }
    );
    if (rating) {
      // The product keeps the sum and the count, so product lists can show ratings without extra queries.
      await Product.updateOne(
        { _id: productId },
        { $inc: { ratingTotal: rating - (before?.rating ?? 0), ratingCount: before?.rating ? 0 : 1 } },
        { session }
      );
    }
    const saved = await Review.findOne({ user: userId, product: productId })
      .populate<{ user: Author }>("user", "firstName lastName")
      .session(session)
      .orFail();
    return { before, saved };
  });
};

// Rating again replaces the earlier one.
const saveRating = async (userId: Id, { productId, rating }: NewRating) => {
  const { before } = await save(userId, productId, { rating });
  return { isNew: !before?.rating, rating: { product: productId, rating } };
};

const saveReview = async (userId: Id, { productId, review }: NewReview) => {
  const { before, saved } = await save(userId, productId, { review });
  // It was saved with a text just now.
  return { isNew: !before?.review, review: toPublicReview(saved as typeof saved & Text) };
};

const toOwnReview = (canReview: boolean, saved: Pick<ReviewFields, "rating" | "review"> | null) => ({
  /** True once the product has been delivered to this customer. */
  canReview,
  rating: toStars(saved?.rating),
  review: saved?.review ?? null,
});

// What the customer wrote about a product, and whether they may write at all.
const getOwnReview = async (userId: Id, productId: Id) => {
  await findProductById(productId);
  const [canReview, saved] = await Promise.all([
    hasReceived(userId, productId),
    Review.findOne({ user: userId, product: productId }).lean(),
  ]);
  return toOwnReview(canReview, saved);
};

// The rating and the text together, so a form can never save only half of itself.
const saveOwnReview = async (userId: Id, productId: Id, { rating, review }: OwnReview) => {
  const { saved } = await save(userId, productId, { rating, review });
  return toOwnReview(true, saved);
};

// Reviews are public, so only the first name and one initial are shown, such as "Asha R."
const toPublicReview = ({ _id, user, rating, review, reviewedAt }: WrittenReview & { user: Author }) => ({
  _id,
  /** Shortened, such as "Asha R." */
  name: user ? `${user.firstName} ${user.lastName.charAt(0)}.` : "Customer",
  rating: toStars(rating),
  review,
  reviewedAt,
});

// The shop has to know who wrote it and about what. Both can be missing after they were deleted.
const toShopReview = ({
  user,
  product,
  ...review
}: WrittenReview & { user: Customer; product: ReviewedProduct }) => ({
  ...toPublicReview({ user, ...review }),
  /** Null when the account no longer exists. */
  customer: user && { _id: user._id, firstName: user.firstName, lastName: user.lastName, email: user.email },
  product: product && { _id: product._id, title: product.title, imageUrl: product.imageUrl },
});

// Written reviews, newest first. All of them have a text, which is why the callers may use the type Text.
const writtenReviews = (choice: QueryFilter<ReviewFields>, page: PageRequest) => {
  const filter: QueryFilter<ReviewFields> = { ...choice, review: { $type: "string" } };
  return {
    find: () =>
      Review.find(filter).sort({ reviewedAt: -1, _id: -1 }).skip(skipTo(page)).limit(page.pageSize),
    count: () => Review.countDocuments(filter),
  };
};

const listReviews = async (productId: Id, { rating, ...page }: ReviewQuery) => {
  await findProductById(productId);
  const written = writtenReviews({ product: productId, ...(rating && { rating }) }, page);
  const [reviews, totalItems] = await Promise.all([
    written.find().populate<Text & { user: Author }>("user", "firstName lastName").lean(),
    written.count(),
  ]);
  return toPage(reviews.map(toPublicReview), totalItems, page);
};

// The reviews of all products, also of hidden ones.
const listReviewsForShop = async ({ productId, ...page }: ShopReviewQuery) => {
  const written = writtenReviews(productId ? { product: productId } : {}, page);
  const [reviews, totalItems] = await Promise.all([
    written
      .find()
      .populate<Text & { user: Customer }>("user", "firstName lastName email")
      .populate<{ product: ReviewedProduct }>("product", "title imageUrl")
      .lean(),
    written.count(),
  ]);
  return toPage(reviews.map(toShopReview), totalItems, page);
};

const getRatingSummary = async (productId: Id) => {
  const product = await findProductById(productId);
  const groups = await Review.aggregate<{ _id: Stars; count: number }>([
    { $match: { product: product._id, rating: { $gte: 1 } } },
    { $group: { _id: "$rating", count: { $sum: 1 } } },
  ]);

  const breakdown: Record<Stars, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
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
const deleteReview = async (user: UserDocument, reviewId: Id) => {
  const { modifiedCount } = await Review.updateOne(
    { _id: reviewId, review: { $type: "string" }, ...(user.role !== "ADMIN" && { user: user._id }) },
    { $unset: { review: 1, reviewedAt: 1 } }
  );
  if (!modifiedCount) throw new AppError(404, "Review not found");
};

export {
  saveRating,
  saveReview,
  getOwnReview,
  saveOwnReview,
  listReviews,
  listReviewsForShop,
  getRatingSummary,
  deleteReview,
};
