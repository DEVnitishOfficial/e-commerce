import mongoose from "mongoose";
import { addressFields } from "./address.model.js";

const ORDER_STATUSES = ["PLACED", "CONFIRMED", "SHIPPED", "DELIVERED", "CANCELLED"];

const text = { type: String, required: true };
const amount = { type: Number, required: true, min: 0 };

// An order is a record of what was agreed. Everything shown on it is copied here,
// so later changes to a product or an address never change an old order.
const orderSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "users", required: true },
    items: [
      {
        product: { type: mongoose.Schema.Types.ObjectId, ref: "products", required: true },
        title: text,
        brand: text,
        color: text,
        imageUrl: text,
        size: text,
        quantity: { type: Number, required: true, min: 1 },
        // For one piece.
        unitPrice: amount,
        unitDiscountedPrice: amount,
      },
    ],
    shippingAddress: { type: new mongoose.Schema(addressFields, { _id: false }), required: true },
    totalItems: amount,
    totalPrice: amount,
    totalDiscountedPrice: amount,
    discount: amount,
    paymentMethod: { type: String, enum: ["COD"], required: true },
    paymentStatus: { type: String, enum: ["PENDING", "PAID", "CANCELLED"], default: "PENDING" },
    status: { type: String, enum: ORDER_STATUSES, required: true },
    statusHistory: [{ _id: false, status: { type: String, enum: ORDER_STATUSES }, at: Date }],
  },
  { timestamps: true }
);

orderSchema.index({ user: 1, createdAt: -1 });
orderSchema.index({ createdAt: -1 });

export { ORDER_STATUSES };
export default mongoose.model("orders", orderSchema);
