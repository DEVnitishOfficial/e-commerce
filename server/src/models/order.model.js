import mongoose from "mongoose";
import { addressFields } from "./address.model.js";

// PENDING: waiting for an online payment. The order is not placed yet.
const ORDER_STATUSES = ["PENDING", "PLACED", "CONFIRMED", "SHIPPED", "OUT_FOR_DELIVERY", "DELIVERED", "CANCELLED"];
const PAYMENT_METHODS = ["ONLINE", "COD"];
// CANCELLED: nothing was paid, and nothing has to be.
const PAYMENT_STATUSES = ["PENDING", "PAID", "CANCELLED", "REFUND_PENDING", "REFUNDED"];

const text = { type: String, required: true };
const amount = { type: Number, required: true, min: 0 };

// An order is a record of what was agreed. Everything shown on it is copied here,
// so later changes to a product or an address never change an old order.
const orderSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "users", required: true },
    // Such as "TA-10245". For people: on the page, on the parcel and on the phone.
    orderNumber: { type: String, required: true, unique: true },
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
    // Chosen by the website for each purchase, so a repeated request finds the order it already made.
    requestKey: String,
    shippingAddress: { type: new mongoose.Schema(addressFields, { _id: false }), required: true },
    totalItems: amount,
    totalPrice: amount,
    totalDiscountedPrice: amount,
    discount: amount,
    paymentMethod: { type: String, enum: PAYMENT_METHODS, required: true },
    paymentStatus: { type: String, enum: PAYMENT_STATUSES, default: "PENDING" },
    // Only for online payment.
    payment: {
      // The customer has to pay before this, and the stock is reserved until then.
      expiresAt: Date,
      // When the server looks at this payment again. Null when there is nothing left to do.
      checkAt: Date,
      // Razorpay's ids of its own order and of the payment.
      gatewayOrderId: String,
      paymentId: String,
      // Such as "upi" or "card".
      method: String,
      paidAt: Date,
      refundedAt: Date,
    },
    status: { type: String, enum: ORDER_STATUSES, required: true },
    // "by" is the user who made the change, and is missing when nobody did. It is kept for the shop and not shown to customers.
    statusHistory: [
      {
        _id: false,
        status: { type: String, enum: ORDER_STATUSES },
        at: Date,
        by: { type: mongoose.Schema.Types.ObjectId, ref: "users" },
      },
    ],
    shipment: {
      courier: String,
      trackingNumber: String,
      trackingUrl: String,
      // A calendar day such as "2027-01-05", so it is the same day in every time zone.
      expectedDelivery: String,
    },
    deliveredAt: Date,
    cancellation: { by: { type: String, enum: ["CUSTOMER", "SHOP", "SYSTEM"] }, reason: String },
  },
  { timestamps: true }
);

orderSchema.index({ user: 1, createdAt: -1 });
orderSchema.index(
  { user: 1, requestKey: 1 },
  { unique: true, partialFilterExpression: { requestKey: { $type: "string" } } }
);
// One payment can never pay for two orders.
for (const field of ["payment.gatewayOrderId", "payment.paymentId"]) {
  orderSchema.index({ [field]: 1 }, { unique: true, partialFilterExpression: { [field]: { $type: "string" } } });
}
orderSchema.index({ "payment.checkAt": 1 }, { partialFilterExpression: { "payment.checkAt": { $type: "date" } } });
orderSchema.index({ status: 1, createdAt: -1 });
orderSchema.index({ createdAt: -1 });

export { ORDER_STATUSES, PAYMENT_METHODS, PAYMENT_STATUSES };
export default mongoose.model("orders", orderSchema);
