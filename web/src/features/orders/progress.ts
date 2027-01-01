import type { Order, OrderStatus } from "@/lib/api/types";
import { formatDate, formatTime } from "../../lib/format.ts";

type Tone = "info" | "warning" | "success" | "danger";

const labels: Record<OrderStatus, string> = {
  PENDING: "Not paid yet",
  PLACED: "Order placed",
  CONFIRMED: "Confirmed",
  SHIPPED: "On its way",
  OUT_FOR_DELIVERY: "Out for delivery",
  DELIVERED: "Delivered",
  CANCELLED: "Cancelled",
};
const tones: Partial<Record<OrderStatus, Tone>> = {
  PENDING: "warning",
  DELIVERED: "success",
  CANCELLED: "danger",
};

export const statusBadge = (status: OrderStatus) => ({
  label: labels[status],
  tone: tones[status] ?? ("info" as const),
});

/** The groups a customer can choose from. Nobody looks for "confirmed" orders. */
export const orderGroups = {
  all: { label: "All", statuses: [] },
  open: {
    label: "On the way",
    statuses: ["PENDING", "PLACED", "CONFIRMED", "SHIPPED", "OUT_FOR_DELIVERY"],
  },
  delivered: { label: "Delivered", statuses: ["DELIVERED"] },
  cancelled: { label: "Cancelled", statuses: ["CANCELLED"] },
} satisfies Record<string, { label: string; statuses: OrderStatus[] }>;

export type OrderGroup = keyof typeof orderGroups;

export const isOrderGroup = (value: string | null): value is OrderGroup =>
  value !== null && Object.hasOwn(orderGroups, value);

type Progress = Pick<Order, "status" | "statusHistory" | "shipment" | "cancellation" | "payment">;

const dateOf = (order: Progress, status: OrderStatus) =>
  order.statusHistory.findLast((entry) => entry.status === status)?.at;

/** The one sentence a customer opens the page for. */
export function progressText(order: Progress): string {
  const date = dateOf(order, order.status);
  const on = date ? ` on ${formatDate(date)}` : "";
  const expected = order.shipment && formatDate(order.shipment.expectedDelivery);
  switch (order.status) {
    case "PENDING":
      return order.payment
        ? `Pay before ${formatTime(order.payment.payBy)} to place this order`
        : "Waiting for your payment";
    case "PLACED":
      return "We are checking your order";
    case "CONFIRMED":
      return "We are packing your order";
    case "SHIPPED":
      return expected ? `Expected by ${expected}` : "The courier has your parcel";
    case "OUT_FOR_DELIVERY":
      return "The courier is bringing your parcel";
    case "DELIVERED":
      return `Delivered${on}`;
    case "CANCELLED":
      return `Cancelled${order.cancellation?.by === "SHOP" ? " by the shop" : ""}${on}`;
  }
}

/** Why the question about cancelling went away. Nothing to explain when the order is cancelled. */
export const cannotCancelText = (status: OrderStatus) => {
  if (status === "CANCELLED") return "";
  return status === "DELIVERED"
    ? "This order has been delivered and can no longer be cancelled"
    : "This order is already on its way and can no longer be cancelled";
};

export type TimelineStep = {
  title: string;
  /** Missing while the step has not happened. */
  at?: string;
  state: "done" | "ahead" | "cancelled";
};

const path = ["PLACED", "CONFIRMED", "SHIPPED", "OUT_FOR_DELIVERY", "DELIVERED"] as const;

/** Every step, with those still ahead. A cancelled order ends at its cancellation. */
export function timeline(order: Progress): TimelineStep[] {
  const steps = path.map((status): TimelineStep => {
    const at = dateOf(order, status);
    return { title: labels[status], at, state: at ? "done" : "ahead" };
  });
  if (order.status !== "CANCELLED") return steps;
  return [
    ...steps.filter(({ state }) => state === "done"),
    { title: labels.CANCELLED, at: dateOf(order, "CANCELLED"), state: "cancelled" },
  ];
}
