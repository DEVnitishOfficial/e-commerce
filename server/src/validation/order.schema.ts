import { z } from "zod";
import { ORDER_STATUSES, PAYMENT_METHODS, PAYMENT_STATUSES } from "../utils/orderStatus.ts";
import { ADDRESS_FIELDS } from "./address.schema.ts";
import { objectId, paginationSchema } from "./common.ts";

const previewSchema = z.object({ addressId: objectId.optional() });

const seenText = z.string().max(500);
const seenAddress = z.object(
  Object.fromEntries(ADDRESS_FIELDS.map((field) => [field, seenText])) as Record<
    (typeof ADDRESS_FIELDS)[number],
    typeof seenText
  >
);

const createOrderSchema = z.object({
  addressId: objectId,
  paymentMethod: z.enum(PAYMENT_METHODS),
  // The total the customer saw. It is only compared, never used as the price.
  expectedTotal: z.number().min(0),
  // What else the customer saw. A different size or a changed street can leave the total the same.
  expectedItems: z.array(z.object({ productId: objectId, size: seenText, quantity: z.number() })).max(100).optional(),
  expectedAddress: seenAddress.optional(),
  // A new random text for each purchase. Sending the same one again gives the same order back.
  requestKey: z.string().regex(/^[A-Za-z0-9-]{16,64}$/, "must be 16 to 64 letters, digits or dashes").optional(),
});

// "PLACED,CONFIRMED" finds orders with either status.
const statusList = z
  .string()
  .max(100)
  .transform((value) => value.split(","))
  .pipe(z.array(z.enum(ORDER_STATUSES)));

const orderHistorySchema = paginationSchema.extend({ status: statusList.optional() });

const reason = z.string().trim().min(3, "must be at least 3 characters").max(300);
const cancelOwnOrderSchema = z.object({ reason: reason.optional() });
const cancelByShopSchema = z.object({ reason });

// The shop works in Indian time, so a day starts at midnight there and not in UTC.
const INDIA_OFFSET_MS = 5.5 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
const todayInIndia = () => new Date(Date.now() + INDIA_OFFSET_MS).toISOString().slice(0, 10);
const startOfDayInIndia = (day: string) => new Date(Date.parse(`${day}T00:00:00Z`) - INDIA_OFFSET_MS);
const day = z.iso.date("must be a date such as 2027-01-31");

const shipOrderSchema = z.object({
  courier: z.string().trim().min(2).max(60),
  trackingNumber: z.string().trim().regex(/^[A-Za-z0-9-]{4,40}$/, "must be 4 to 40 letters, digits or dashes"),
  trackingUrl: z.url({ protocol: /^https$/, error: "must be an https link" }).max(500).optional(),
  expectedDelivery: day.refine((value) => value >= todayInIndia(), "cannot be in the past"),
});

const adminOrderListSchema = paginationSchema
  .extend({
    status: z.enum(ORDER_STATUSES).optional(),
    paymentStatus: z.enum(PAYMENT_STATUSES).optional(),
    orderId: objectId.optional(),
    orderNumber: z.string().trim().toUpperCase().regex(/^TA-\d+$/, "must look like TA-10245").optional(),
    email: z.string().trim().toLowerCase().max(254).optional(),
    from: day.optional(),
    to: day.optional(),
  })
  .refine(({ from, to }) => !from || !to || from <= to, { path: ["from"], message: "cannot be after \"to\"" })
  // "to" includes that whole day, so the search ends where the next day starts.
  .transform(({ from, to, ...rest }) => ({
    ...rest,
    from: from && startOfDayInIndia(from),
    to: to && new Date(startOfDayInIndia(to).getTime() + DAY_MS),
  }));

export {
  previewSchema,
  createOrderSchema,
  orderHistorySchema,
  cancelOwnOrderSchema,
  cancelByShopSchema,
  shipOrderSchema,
  adminOrderListSchema,
};

export type PreviewRequest = z.infer<typeof previewSchema>;
export type OwnCancellation = z.infer<typeof cancelOwnOrderSchema>;
export type ShopCancellation = z.infer<typeof cancelByShopSchema>;
export type NewOrder = z.infer<typeof createOrderSchema>;
export type OrderHistoryQuery = z.infer<typeof orderHistorySchema>;
export type Shipment = z.infer<typeof shipOrderSchema>;
export type ShopOrderQuery = z.infer<typeof adminOrderListSchema>;
