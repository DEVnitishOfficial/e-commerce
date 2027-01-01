import type { ReturnReason, ReturnStatus, ShopReturn } from "@/lib/api/types";
import { formatPrice } from "../../lib/format.ts";

/** The work of the shop, in the order in which it happens. The labels say what is waiting. */
export const returnGroups = {
  all: { label: "All", status: undefined },
  new: { label: "To check", status: "REQUESTED" },
  pickup: { label: "Waiting for the items", status: "APPROVED" },
  received: { label: "To refund or replace", status: "RECEIVED" },
  sent: { label: "Replacement sent", status: "SHIPPED" },
  done: { label: "Completed", status: "COMPLETED" },
  rejected: { label: "Rejected", status: "REJECTED" },
  cancelled: { label: "Cancelled", status: "CANCELLED" },
} as const satisfies Record<string, { label: string; status: ReturnStatus | undefined }>;

export type ReturnGroup = keyof typeof returnGroups;

export const isReturnGroup = (value: string | null): value is ReturnGroup =>
  value !== null && Object.hasOwn(returnGroups, value);

/** Marigold means that the shop has to do something. */
export const shopReturnBadge = {
  REQUESTED: { label: returnGroups.new.label, tone: "warning" },
  APPROVED: { label: returnGroups.pickup.label, tone: "info" },
  RECEIVED: { label: returnGroups.received.label, tone: "warning" },
  SHIPPED: { label: returnGroups.sent.label, tone: "info" },
  COMPLETED: { label: returnGroups.done.label, tone: "success" },
  REJECTED: { label: returnGroups.rejected.label, tone: "danger" },
  CANCELLED: { label: returnGroups.cancelled.label, tone: "neutral" },
} as const satisfies Record<ReturnStatus, { label: string; tone: string }>;

/** The customer's reason, as the shop reads it. */
export const shopReasonText: Record<ReturnReason, string> = {
  WRONG_SIZE: "The size does not fit",
  DAMAGED: "Damaged or does not work",
  WRONG_ITEM: "A different item was sent",
  NOT_AS_SHOWN: "Looks different from the pictures",
  CHANGED_MIND: "Not wanted any more",
};

/** What the customer gets, such as "₹1,200 back". */
export const returnAim = ({ refund }: Pick<ShopReturn, "refund">) =>
  refund ? `${formatPrice(refund.amount)} back` : "Replacement";

/** What the shop reads when there is nothing to do. */
export function restText({ status, refund }: Pick<ShopReturn, "status" | "refund">): string {
  const amount = refund ? formatPrice(refund.amount) : "";
  switch (status) {
    case "RECEIVED":
      return `Nothing to do. ${amount} goes back to the customer by itself through Razorpay. If this stays for more than a day, check the balance in the Razorpay dashboard.`;
    case "REJECTED":
      return "Nothing to do. The return was rejected, and the customer sees the reason.";
    case "CANCELLED":
      return "Nothing to do. The customer keeps the items.";
    default:
      return refund
        ? `Nothing to do. The customer got ${amount} back.`
        : "Nothing to do. The customer has the replacement.";
  }
}

/** Reads a return number, an order number with "TA", or a whole email. Undefined when it is none of them. */
export function readReturnSearch(
  text: string,
): { returnNumber: string } | { orderNumber: string } | { email: string } | undefined {
  const value = text.trim();
  const [, letters, digits] = /^(rt|ta)?[\s-]*(\d{1,12})$/i.exec(value) ?? [];
  if (digits) {
    return letters?.toLowerCase() === "ta"
      ? { orderNumber: `TA-${digits}` }
      : { returnNumber: `RT-${digits}` };
  }
  if (/^\S+@\S+$/.test(value) && value.length <= 254) return { email: value };
  return undefined;
}
