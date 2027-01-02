import mongoose, { type HydratedDocument, type InferSchemaType } from "mongoose";
import { ORDER_STATUSES, PAYMENT_METHODS, PAYMENT_STATUSES } from "../utils/orderStatus.ts";
import { addressFields } from "./address.model.ts";

const text = { type: String, required: true } as const;
const amount = { type: Number, required: true, min: 0 } as const;

// "by" is the user who made the change, and is missing when nobody did. It is kept for the shop and not shown to
// customers.
const statusEntrySchema = new mongoose.Schema(
  {
    status: { type: String, enum: ORDER_STATUSES, required: true },
    at: { type: Date, required: true },
    by: { type: mongoose.Schema.Types.ObjectId, ref: "users" },
  },
  { _id: false }
);

// Only for online payment.
const paymentSchema = new mongoose.Schema(
  {
    // The customer has to pay before this, and the stock is reserved until then.
    expiresAt: { type: Date, required: true },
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
  { _id: false }
);

// The code and what it saved, as agreed when ordering.
const usedCouponSchema = new mongoose.Schema({ code: text, discount: amount }, { _id: false });

const shipmentSchema = new mongoose.Schema(
  {
    courier: text,
    trackingNumber: text,
    trackingUrl: String,
    // A calendar day such as "2027-01-05", so it is the same day in every time zone.
    expectedDelivery: text,
  },
  { _id: false }
);

const cancellationSchema = new mongoose.Schema(
  { by: { type: String, enum: ["CUSTOMER", "SHOP", "SYSTEM"], required: true }, reason: String },
  { _id: false }
);

const invoiceSchema = new mongoose.Schema(
  {
    // Such as "INV-2627-00001".
    number: text,
    issuedAt: { type: Date, required: true },
    // As it was on that day.
    seller: {
      type: new mongoose.Schema({ name: text, address: String, email: String }, { _id: false }),
      required: true,
    },
  },
  { _id: false }
);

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
        // How many of them are part of a return. Only a return that the customer cancels gives them free again.
        inReturn: { type: Number, default: 0, min: 0 },
        // For one piece.
        unitPrice: amount,
        unitDiscountedPrice: amount,
      },
    ],
    // Chosen by the website for each purchase, so a repeated request finds the order it already made.
    requestKey: String,
    shippingAddress: { type: new mongoose.Schema(addressFields, { _id: false }), required: true },
    totalItems: amount,
    // totalPrice - discount - coupon.discount = totalDiscountedPrice, which is what the customer pays.
    totalPrice: amount,
    totalDiscountedPrice: amount,
    discount: amount,
    coupon: usedCouponSchema,
    paymentMethod: { type: String, enum: PAYMENT_METHODS, required: true },
    paymentStatus: { type: String, enum: PAYMENT_STATUSES, default: "PENDING" },
    payment: paymentSchema,
    status: { type: String, enum: ORDER_STATUSES, required: true },
    statusHistory: [statusEntrySchema],
    // From the moment the shop confirms the order. It stays when the order is cancelled later.
    invoice: invoiceSchema,
    shipment: shipmentSchema,
    deliveredAt: Date,
    cancellation: cancellationSchema,
  },
  { timestamps: true }
);

orderSchema.index({ user: 1, createdAt: -1 });
orderSchema.index(
  { user: 1, requestKey: 1 },
  { unique: true, partialFilterExpression: { requestKey: { $type: "string" } } }
);
// One payment can never pay for two orders, and two orders never share an invoice.
for (const field of ["payment.gatewayOrderId", "payment.paymentId", "invoice.number"]) {
  orderSchema.index({ [field]: 1 }, { unique: true, partialFilterExpression: { [field]: { $type: "string" } } });
}
orderSchema.index({ "payment.checkAt": 1 }, { partialFilterExpression: { "payment.checkAt": { $type: "date" } } });
// For finding what is bought together with a product.
orderSchema.index({ "items.product": 1, createdAt: -1 });
orderSchema.index({ status: 1, createdAt: -1 });
orderSchema.index({ createdAt: -1 });

type Order = InferSchemaType<typeof orderSchema>;
type OrderDocument = HydratedDocument<Order>;

export type { Order, OrderDocument };
export { shipmentSchema };
export default mongoose.model("orders", orderSchema);
