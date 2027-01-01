import { z } from "zod";
import { todayInIndia } from "../utils/day.ts";
import { RETURN_KINDS, RETURN_REASONS, RETURN_STATUSES } from "../utils/returnStatus.ts";
import { objectId, paginationSchema, sizeName } from "./common.ts";
import { orderNumber, reason, requestKey } from "./order.schema.ts";

const line = z.object({ itemId: objectId, quantity: z.number().int().min(1).max(10) });
const isEachOnce = (items: { itemId: string }[]) => new Set(items.map(({ itemId }) => itemId)).size === items.length;
const ONCE = "must contain each item only once";

const previewReturnSchema = z.object({ items: z.array(line).min(1).max(100).refine(isEachOnce, ONCE) });

const createReturnSchema = z.object({
  kind: z.enum(RETURN_KINDS),
  reason: z.enum(RETURN_REASONS),
  note: z.string().trim().max(500).optional(),
  // "newSize" is for a replacement in another size.
  items: z.array(line.extend({ newSize: sizeName.optional() })).min(1).max(100).refine(isEachOnce, ONCE),
  // Needed when money goes back for an order that was paid in cash.
  upiId: z
    .string()
    .trim()
    .regex(/^[A-Za-z0-9._-]{2,64}@[A-Za-z][A-Za-z0-9]{1,31}$/, "must look like name@bank")
    .optional(),
  requestKey,
});

const approveReturnSchema = z.object({
  courier: z.string().trim().min(2).max(60),
  pickupOn: z.iso
    .date("must be a date such as 2027-01-31")
    .refine((value) => value >= todayInIndia(), "cannot be in the past"),
});
const rejectReturnSchema = z.object({ reason });
const receiveReturnSchema = z.object({ restock: z.boolean() });
const refundByHandSchema = z.object({
  reference: z.string().trim().regex(/^[A-Za-z0-9-]{4,40}$/, "must be 4 to 40 letters, digits or dashes"),
});

const adminReturnListSchema = paginationSchema.extend({
  status: z.enum(RETURN_STATUSES).optional(),
  orderId: objectId.optional(),
  orderNumber: orderNumber.optional(),
  returnNumber: z.string().trim().toUpperCase().regex(/^RT-\d+$/, "must look like RT-10012").optional(),
  email: z.string().trim().toLowerCase().max(254).optional(),
});

export {
  previewReturnSchema,
  createReturnSchema,
  approveReturnSchema,
  rejectReturnSchema,
  receiveReturnSchema,
  refundByHandSchema,
  adminReturnListSchema,
};

export type ReturnPreviewRequest = z.infer<typeof previewReturnSchema>;
export type NewReturn = z.infer<typeof createReturnSchema>;
export type Pickup = z.infer<typeof approveReturnSchema>;
export type ReturnRejection = z.infer<typeof rejectReturnSchema>;
export type ReturnReceipt = z.infer<typeof receiveReturnSchema>;
export type RefundByHand = z.infer<typeof refundByHandSchema>;
export type ShopReturnQuery = z.infer<typeof adminReturnListSchema>;
