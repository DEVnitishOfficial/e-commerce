// PENDING: waiting for an online payment. The order is not placed yet.
const ORDER_STATUSES = [
  "PENDING",
  "PLACED",
  "CONFIRMED",
  "SHIPPED",
  "OUT_FOR_DELIVERY",
  "DELIVERED",
  "CANCELLED",
] as const;
const PAYMENT_METHODS = ["ONLINE", "COD"] as const;
// CANCELLED: nothing was paid, and nothing has to be.
const PAYMENT_STATUSES = ["PENDING", "PAID", "CANCELLED", "REFUND_PENDING", "REFUNDED"] as const;

type OrderStatus = (typeof ORDER_STATUSES)[number];
type PaymentMethod = (typeof PAYMENT_METHODS)[number];
type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export { ORDER_STATUSES, PAYMENT_METHODS, PAYMENT_STATUSES };
export type { OrderStatus, PaymentMethod, PaymentStatus };
