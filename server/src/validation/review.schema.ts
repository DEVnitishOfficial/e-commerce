import { z } from "zod";
import { objectId, paginationSchema } from "./common.ts";

const rating = z.number().int("must be a whole number").min(1, "must be from 1 to 5").max(5, "must be from 1 to 5");
const review = z
  .string()
  .trim()
  .min(3, "must be at least 3 characters")
  .max(2000, "must be at most 2000 characters");

const ratingSchema = z.object({ productId: objectId, rating });
const reviewSchema = z.object({ productId: objectId, review });
// "review: null" removes the text. It must be sent, so the text cannot be removed by accident.
const ownReviewSchema = z.object({ rating, review: review.nullable() });
const productParams = z.object({ productId: objectId });
const reviewListQuery = paginationSchema.extend({
  rating: z.coerce.number().int().min(1).max(5).optional(),
});

const shopReviewsQuery = paginationSchema.extend({ productId: objectId.optional() });

export { shopReviewsQuery, ratingSchema, reviewSchema, ownReviewSchema, productParams, reviewListQuery };

export type NewRating = z.infer<typeof ratingSchema>;
export type NewReview = z.infer<typeof reviewSchema>;
export type OwnReview = z.infer<typeof ownReviewSchema>;
export type ReviewQuery = z.infer<typeof reviewListQuery>;
export type ShopReviewQuery = z.infer<typeof shopReviewsQuery>;
