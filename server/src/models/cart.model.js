import mongoose from "mongoose";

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
  },
  { timestamps: true }
);

export default mongoose.model("cart", cartSchema);
