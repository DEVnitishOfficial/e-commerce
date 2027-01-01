import { addDays, dayInIndia, todayInIndia } from "./day.ts";

// REFUND gives the money back. REPLACEMENT sends the same product again, also in another size.
const RETURN_KINDS = ["REFUND", "REPLACEMENT"] as const;
const RETURN_REASONS = ["WRONG_SIZE", "DAMAGED", "WRONG_ITEM", "NOT_AS_SHOWN", "CHANGED_MIND"] as const;
// REQUESTED: the shop has to look at it. APPROVED: a courier picks the items up. RECEIVED: the shop has them.
// SHIPPED: the replacement is on its way. COMPLETED: the customer has the money or the replacement.
const RETURN_STATUSES = [
  "REQUESTED",
  "APPROVED",
  "RECEIVED",
  "SHIPPED",
  "COMPLETED",
  "REJECTED",
  "CANCELLED",
] as const;
// An online payment goes back the way it came. For cash, the shop sends the money to a UPI id.
const REFUND_METHODS = ["ONLINE", "UPI"] as const;

type ReturnKind = (typeof RETURN_KINDS)[number];
type ReturnReason = (typeof RETURN_REASONS)[number];
type ReturnStatus = (typeof RETURN_STATUSES)[number];
type RefundMethod = (typeof REFUND_METHODS)[number];

const RETURN_DAYS = 7;

/** The last day on which a return can be asked for. The day of the delivery does not count. */
const lastReturnDay = (deliveredAt: Date) => addDays(dayInIndia(deliveredAt), RETURN_DAYS);
const isReturnOpen = (deliveredAt?: Date | null) =>
  Boolean(deliveredAt && todayInIndia() <= lastReturnDay(deliveredAt));

export { REFUND_METHODS, RETURN_KINDS, RETURN_REASONS, RETURN_STATUSES, isReturnOpen, lastReturnDay };
export type { RefundMethod, ReturnKind, ReturnReason, ReturnStatus };
