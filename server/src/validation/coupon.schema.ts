import { z } from "zod";
import { COUPON_KINDS } from "../models/coupon.model.ts";

const code = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z0-9]{4,20}$/, "must be 4 to 20 letters and digits");
// What a customer types can be anything. A wrong code is not a mistake in the request.
const applyCouponSchema = z.object({ code: z.string().trim().toUpperCase().min(1, "is required").max(50) });

const whole = (min: number, max: number) => z.number().int("must be a whole number").min(min).max(max);
const day = z.iso.date("must be a date such as 2027-01-31");

// Everything is required, so a change can never reset something that was simply left out.
const fields = {
  kind: z.enum(COUPON_KINDS),
  value: whole(1, 1_000_000),
  maxDiscount: whole(1, 1_000_000).nullable(),
  minTotal: whole(0, 10_000_000),
  startsOn: day,
  endsOn: day.nullable(),
  maxUses: whole(1, 1_000_000).nullable(),
  maxUsesPerCustomer: whole(1, 1000).nullable(),
  isFirstOrderOnly: z.boolean(),
  isPublic: z.boolean(),
  isActive: z.boolean(),
};

const MAX_PERCENT = 90;
type Terms = z.infer<z.ZodObject<typeof fields>>;
const checkTerms = <Schema extends z.ZodType<Terms>>(schema: Schema) =>
  schema
    .refine(({ kind, value }) => kind !== "PERCENT" || value <= MAX_PERCENT, {
      path: ["value"],
      message: `cannot be more than ${MAX_PERCENT} percent`,
    })
    .refine(({ kind, maxDiscount }) => kind === "PERCENT" || maxDiscount === null, {
      path: ["maxDiscount"],
      message: "is only for a percentage",
    })
    // Otherwise an order could cost nothing, or less.
    .refine(({ kind, value, minTotal }) => kind !== "AMOUNT" || minTotal > value, {
      path: ["minTotal"],
      message: "must be higher than the discount",
    })
    .refine(({ startsOn, endsOn }) => !endsOn || endsOn >= startsOn, {
      path: ["endsOn"],
      message: "cannot be before the first day",
    });

const createCouponSchema = checkTerms(z.strictObject({ code, ...fields }));
// "revision" is the one that the admin saw.
const updateCouponSchema = checkTerms(z.strictObject({ ...fields, revision: whole(0, Number.MAX_SAFE_INTEGER) }));

export { applyCouponSchema, createCouponSchema, updateCouponSchema };

export type CouponRequest = z.infer<typeof applyCouponSchema>;
export type NewCoupon = z.infer<typeof createCouponSchema>;
export type CouponTerms = z.infer<typeof updateCouponSchema>;
