import type { Order, OrderStatus } from "@/features/orders/order";
import { formatPrice, formatTime } from "../../lib/format.ts";

type PlacedText = {
  title: string;
  lead: string;
  /** What still has to happen. Empty when the order is finished. */
  steps: { title: string; text: string }[];
};

const leads: Record<OrderStatus, string> = {
  PENDING: "Your items are reserved.",
  PLACED: "Your order is placed.",
  CONFIRMED: "Your order is confirmed.",
  SHIPPED: "Your order is on its way.",
  OUT_FOR_DELIVERY: "Your order is out for delivery.",
  DELIVERED: "Your order was delivered.",
  CANCELLED: "It will not be delivered.",
};

/** Customers can open this page again much later, so it says what is true now. */
export function placedText(
  order: Pick<
    Order,
    "status" | "paymentStatus" | "payment" | "cancellation" | "totalDiscountedPrice"
  >,
  firstName: string,
): PlacedText {
  const { status, paymentStatus } = order;
  const total = formatPrice(order.totalDiscountedPrice);
  const isDue = paymentStatus === "PENDING";
  if (status === "PENDING") {
    const until = order.payment ? ` before ${formatTime(order.payment.payBy)}` : "";
    return {
      title: "Finish your payment",
      lead: `${leads.PENDING} Pay ${total}${until} to place this order.`,
      steps: [],
    };
  }
  const isFinished = status === "DELIVERED" || status === "CANCELLED";

  const payment = {
    PENDING: `You pay ${total} when it arrives.`,
    PAID: `You paid ${total}.`,
    CANCELLED:
      order.cancellation?.by === "SYSTEM"
        ? "It was not paid in time, so the items are back in your bag."
        : "You have nothing to pay.",
    REFUND_PENDING: `We are sending ${total} back to you.`,
    REFUNDED: `We sent ${total} back to you.`,
  }[paymentStatus];

  const steps = [
    status === "PLACED" && {
      title: "We check your order",
      text: "You will not have to do anything.",
    },
    (status === "PLACED" || status === "CONFIRMED") && {
      title: "We send it",
      text: "You can cancel until then.",
    },
    !isFinished && {
      title: "It arrives",
      text: isDue ? `Please have ${total} in cash ready for the courier.` : "It is already paid.",
    },
  ];

  return {
    title: status === "CANCELLED" ? "This order was cancelled" : `Thank you, ${firstName}`,
    lead: `${leads[status]} ${payment}`,
    steps: steps.filter((step) => step !== false),
  };
}
