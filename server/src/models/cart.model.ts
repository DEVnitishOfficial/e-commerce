import mongoose, { type HydratedDocument, type InferSchemaType } from "mongoose";

// Customers always pay the product's current price, so the cart is never out of date.
const cartSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "users", required: true, unique: true },
    items: [
      {
        product: { type: mongoose.Schema.Types.ObjectId, ref: "products", required: true },
        size: { type: String, required: true },
        quantity: { type: Number, required: true, min: 1 },
        // What one cost when the customer last changed this item. Only for telling them that it changed.
        seenPrice: { type: Number },
      },
    ],
    // Only the code. What it saves is calculated each time, like every other price.
    couponCode: { type: String, default: null },
    // The newest choices that joined from a visitor's bag. They must not come back after being ordered or removed.
    joinedKeys: { type: [String], default: [] },
  },
  { timestamps: true }
);

type Cart = InferSchemaType<typeof cartSchema>;
type CartDocument = HydratedDocument<Cart>;

export type { Cart, CartDocument };
export default mongoose.model("cart", cartSchema);
