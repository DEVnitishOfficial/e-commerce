import mongoose, { type HydratedDocument, type InferSchemaType } from "mongoose";

// One document per customer and product. It can hold a rating, a written review or both.
const reviewSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "users", required: true },
    product: { type: mongoose.Schema.Types.ObjectId, ref: "products", required: true },
    rating: { type: Number, min: 1, max: 5 },
    review: { type: String },
    reviewedAt: { type: Date },
  },
  { timestamps: true }
);

reviewSchema.index({ user: 1, product: 1 }, { unique: true });
reviewSchema.index({ product: 1, reviewedAt: -1 });
reviewSchema.index({ reviewedAt: -1 });

/** A rating is always one of these, because requests are checked for it. */
type Stars = 1 | 2 | 3 | 4 | 5;
type Review = InferSchemaType<typeof reviewSchema>;
type ReviewDocument = HydratedDocument<Review>;

export type { Stars, Review, ReviewDocument };
export default mongoose.model("reviews", reviewSchema);
