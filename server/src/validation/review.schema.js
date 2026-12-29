import { z } from "zod";
import { objectId } from "./common.js";

const ratingSchema = z.object({
  productId: objectId,
  rating: z.number().int("must be a whole number").min(1, "must be from 1 to 5").max(5, "must be from 1 to 5"),
});

const reviewSchema = z.object({ productId: objectId, review: z.string().trim().min(3).max(2000) });

export { ratingSchema, reviewSchema };
