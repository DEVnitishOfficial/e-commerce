import { formatPrice } from "../../lib/format.ts";
import type { Order, OrderStatus } from "../orders/order.ts";

/** An order with what only the shop may see. */
export type ShopOrder = Order & {
  /** The only status it can get next. Null when it is finished. */
  nextStatus: OrderStatus | null;
  /** For finding the payment in the Razorpay dashboard. Null when nothing was paid online. */
  gatewayPaymentId: string | null;
  /** Null when the account no longer exists. */
  customer: {
    _id: string;
    firstName: string;
    lastName: string;
    email: string;
    mobileNo?: string;
  } | null;
};

export type OrderCounts = Record<OrderStatus, number>;

/** The work of the shop, in the order in which it happens. The labels say what is waiting. */
export const orderGroups = {
  all: { label: "All", status: undefined },
  new: { label: "To confirm", status: "PLACED" },
  packing: { label: "To send", status: "CONFIRMED" },
  sent: { label: "With the courier", status: "SHIPPED" },
  arriving: { label: "Out for delivery", status: "OUT_FOR_DELIVERY" },
  delivered: { label: "Delivered", status: "DELIVERED" },
  cancelled: { label: "Cancelled", status: "CANCELLED" },
  unpaid: { label: "Not paid yet", status: "PENDING" },
} as const satisfies Record<string, { label: string; status: OrderStatus | undefined }>;

export type ShopOrderGroup = keyof typeof orderGroups;

export const isShopOrderGroup = (value: string | null): value is ShopOrderGroup =>
  value !== null && Object.hasOwn(orderGroups, value);

/** Marigold means that the shop has to do something. */
export const shopBadge = {
  PENDING: { label: orderGroups.unpaid.label, tone: "neutral" },
  PLACED: { label: orderGroups.new.label, tone: "warning" },
  CONFIRMED: { label: orderGroups.packing.label, tone: "warning" },
  SHIPPED: { label: orderGroups.sent.label, tone: "info" },
  OUT_FOR_DELIVERY: { label: orderGroups.arriving.label, tone: "info" },
  DELIVERED: { label: orderGroups.delivered.label, tone: "success" },
  CANCELLED: { label: orderGroups.cancelled.label, tone: "danger" },
} as const satisfies Record<OrderStatus, { label: string; tone: string }>;

/** The payment as the shop sees it. */
export function shopPaymentText(order: ShopOrder): string {
  const total = formatPrice(order.totalDiscountedPrice);
  const isOnline = order.paymentMethod === "ONLINE";
  switch (order.paymentStatus) {
    case "PENDING":
      return isOnline
        ? `We have not received ${total} yet.`
        : `Cash on delivery. The courier collects ${total}.`;
    case "PAID":
      return isOnline
        ? `${total} was paid online. The courier collects nothing.`
        : `${total} was collected in cash.`;
    case "CANCELLED":
      return "Nothing to collect. The order was cancelled.";
    case "REFUND_PENDING":
      return `${total} is being sent back to the customer. If this stays for more than a day, check the balance in the Razorpay dashboard.`;
    case "REFUNDED":
      return `${total} was sent back to the customer.`;
  }
}

/** Reads "TA-10245", "ta10245", "10245" or a whole email. Undefined when it is none of them. */
export function readSearch(text: string): { orderNumber: string } | { email: string } | undefined {
  const value = text.trim();
  const digits = /^(?:ta)?[\s-]*(\d{1,12})$/i.exec(value)?.[1];
  if (digits) return { orderNumber: `TA-${digits}` };
  if (/^\S+@\S+$/.test(value) && value.length <= 254) return { email: value };
  return undefined;
}
