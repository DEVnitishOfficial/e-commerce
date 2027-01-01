import mongoose, { type HydratedDocument, type InferSchemaType } from "mongoose";

const COUPON_KINDS = ["PERCENT", "AMOUNT"] as const;

const couponSchema = new mongoose.Schema(
  {
    // What the customer types, such as "WELCOME10". Orders keep it, so it never changes.
    code: { type: String, required: true, unique: true },
    kind: { type: String, enum: COUPON_KINDS, required: true },
    // Percent, or whole rupees.
    value: { type: Number, required: true, min: 1 },
    // The most a percentage can save. Null for no limit.
    maxDiscount: { type: Number, default: null },
    // The bag must cost at least this much, after product discounts.
    minTotal: { type: Number, default: 0 },
    // Calendar days in India, such as "2027-01-31". The last day is included, and null means no end.
    startsOn: { type: String, required: true },
    endsOn: { type: String, default: null },
    // For all customers together, and for each one. Null for no limit.
    maxUses: { type: Number, default: null },
    maxUsesPerCustomer: { type: Number, default: null },
    isFirstOrderOnly: { type: Boolean, default: false },
    // False for a code that only some people are told about.
    isPublic: { type: Boolean, default: true },
    isActive: { type: Boolean, default: true },
    // Goes up with every change by the shop. A page that was opened before the last change cannot undo it.
    revision: { type: Number, default: 0 },
    // Orders that were not cancelled. Changed together with the order, in one transaction.
    usedCount: { type: Number, default: 0, min: 0 },
  },
  { timestamps: true }
);

type Coupon = InferSchemaType<typeof couponSchema>;
type CouponDocument = HydratedDocument<Coupon>;

export type { Coupon, CouponDocument };
export { COUPON_KINDS };
export default mongoose.model("coupons", couponSchema);
