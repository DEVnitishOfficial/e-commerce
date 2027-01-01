import type { Order } from "@/lib/api/types";
import { formatDate, formatPrice } from "../../lib/format.ts";

type Paid = Pick<
  Order,
  "status" | "paymentMethod" | "paymentStatus" | "payment" | "totalDiscountedPrice"
>;

const methods: Record<string, string> = {
  upi: " by UPI",
  card: " by card",
  netbanking: " by net banking",
  wallet: " with a wallet",
};

const on = (date?: string | null) => (date ? ` on ${formatDate(date)}` : "");

/** What the customer paid or still has to pay, and what comes back. */
export function paymentText(order: Paid): string {
  const { paymentMethod, paymentStatus, payment } = order;
  const total = formatPrice(order.totalDiscountedPrice);
  const isOnline = paymentMethod === "ONLINE";
  switch (paymentStatus) {
    case "PENDING":
      return isOnline
        ? `We have not received ${total} yet.`
        : `Cash on delivery. Please have ${total} ready for the courier.`;
    case "PAID":
      return isOnline
        ? `Paid online${methods[payment?.method ?? ""] ?? ""}${on(payment?.paidAt)}.`
        : "Paid in cash on delivery.";
    case "CANCELLED":
      return "Nothing to pay. The order was cancelled.";
    case "REFUND_PENDING":
      return `You get ${total} back. We are sending it to the way you paid.`;
    case "REFUNDED":
      return `We sent ${total} back${on(payment?.refundedAt)}. Your bank can take up to 7 working days to show it.`;
  }
}

/** What happens to the money when this order is cancelled now. */
export function cancelText(order: Paid): string {
  if (order.status === "PENDING") {
    return "The items go back to your bag, so you can still order them. If you have just paid, you get the money back.";
  }
  return order.paymentStatus === "PAID"
    ? `This cannot be undone. You get ${formatPrice(order.totalDiscountedPrice)} back to the way you paid, usually within 7 working days.`
    : "This cannot be undone. You have not paid anything yet, so there is nothing to refund.";
}
