import mongoose, { type HydratedDocument, type InferSchemaType } from "mongoose";
import { REFUND_METHODS, RETURN_KINDS, RETURN_REASONS, RETURN_STATUSES } from "../utils/returnStatus.ts";
import { shipmentSchema } from "./order.model.ts";

const text = { type: String, required: true } as const;
const id = { type: mongoose.Schema.Types.ObjectId, required: true } as const;

// "by" is kept for the shop, and is missing when the server did it.
const statusEntrySchema = new mongoose.Schema(
  {
    status: { type: String, enum: RETURN_STATUSES, required: true },
    at: { type: Date, required: true },
    by: { type: mongoose.Schema.Types.ObjectId, ref: "users" },
  },
  { _id: false }
);

// Copied from the order, so the return can be read without it.
const itemSchema = new mongoose.Schema(
  {
    // The id of the item in the order.
    item: id,
    product: id,
    title: text,
    imageUrl: text,
    size: text,
    quantity: { type: Number, required: true, min: 1 },
    // Only for a refund: what was paid for each of these pieces.
    paidPerPiece: { type: [Number], default: undefined },
    // Only for a replacement. The same as "size" when nothing changes.
    newSize: String,
  },
  { _id: false }
);

const pickupSchema = new mongoose.Schema(
  // "on" is a calendar day in India, such as "2027-01-31".
  { courier: text, on: text },
  { _id: false }
);

const refundSchema = new mongoose.Schema(
  {
    method: { type: String, enum: REFUND_METHODS, required: true },
    amount: { type: Number, required: true, min: 1 },
    // Where the money goes when the order was paid in cash.
    upiId: String,
    // Only for an online payment: when the server works on this refund again. Null when nothing is left to do.
    checkAt: Date,
    // The number of the bank transfer, or Razorpay's id of the refund.
    reference: String,
    refundedAt: Date,
  },
  { _id: false }
);

const returnSchema = new mongoose.Schema(
  {
    // Such as "RT-10012", for the parcel and for asking about it.
    returnNumber: { type: String, required: true, unique: true },
    order: { ...id, ref: "orders" },
    orderNumber: text,
    user: { ...id, ref: "users" },
    // Chosen by the website for each request, so sending it twice finds the return it already made.
    requestKey: text,
    kind: { type: String, enum: RETURN_KINDS, required: true },
    reason: { type: String, enum: RETURN_REASONS, required: true },
    note: String,
    items: [itemSchema],
    status: { type: String, enum: RETURN_STATUSES, required: true },
    statusHistory: [statusEntrySchema],
    pickup: pickupSchema,
    // What the shop decided when the items came back: whether they can be sold again.
    isRestocked: Boolean,
    rejectedBecause: String,
    // Only for a refund, and only for a replacement.
    refund: refundSchema,
    shipment: shipmentSchema,
  },
  { timestamps: true }
);

returnSchema.index({ order: 1, createdAt: -1 });
returnSchema.index({ user: 1, requestKey: 1 }, { unique: true });
returnSchema.index({ status: 1, createdAt: -1 });
returnSchema.index({ createdAt: -1 });
returnSchema.index({ "refund.refundedAt": 1 });
returnSchema.index({ "refund.checkAt": 1 }, { partialFilterExpression: { "refund.checkAt": { $type: "date" } } });

type Return = InferSchemaType<typeof returnSchema>;
type ReturnDocument = HydratedDocument<Return>;

export type { Return, ReturnDocument };
export default mongoose.model("returns", returnSchema);
