import mongoose, { type HydratedDocument, type InferSchemaType } from "mongoose";

// One document per customer and saved product.
const wishlistItemSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "users", required: true },
    product: { type: mongoose.Schema.Types.ObjectId, ref: "products", required: true },
    // What it cost when it was saved. Only for telling the customer that it is cheaper now.
    seenPrice: { type: Number, required: true },
  },
  { timestamps: true }
);

wishlistItemSchema.index({ user: 1, product: 1 }, { unique: true });
wishlistItemSchema.index({ user: 1, _id: -1 });

type WishlistItem = InferSchemaType<typeof wishlistItemSchema>;
type WishlistItemDocument = HydratedDocument<WishlistItem>;

export type { WishlistItem, WishlistItemDocument };
export default mongoose.model("wishlist_items", wishlistItemSchema);
