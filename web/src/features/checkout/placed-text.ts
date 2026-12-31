import type { Order, OrderStatus } from "@/features/orders/order";
import { formatPrice } from "../../lib/format.ts";

type PlacedText = {
  title: string;
  lead: string;
  /** What still has to happen. Empty when the order is finished. */
  steps: { title: string; text: string }[];
};

const leads: Record<OrderStatus, string> = {
  PLACED: "Your order is placed.",
  CONFIRMED: "Your order is confirmed.",
  SHIPPED: "Your order is on its way.",
  OUT_FOR_DELIVERY: "Your order is out for delivery.",
  DELIVERED: "Your order was delivered.",
  CANCELLED: "It will not be delivered.",
};

/** Customers can open this page again much later, so it says what is true now. */
export function placedText(
  order: Pick<Order, "status" | "paymentStatus" | "totalDiscountedPrice">,
  firstName: string,
): PlacedText {
  const { status, paymentStatus } = order;
  const total = formatPrice(order.totalDiscountedPrice);
  const isDue = paymentStatus === "PENDING";
  const isFinished = status === "DELIVERED" || status === "CANCELLED";

  const payment = {
    PENDING: `You pay ${total} when it arrives.`,
    PAID: `You paid ${total}.`,
    CANCELLED: "You have nothing to pay.",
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
