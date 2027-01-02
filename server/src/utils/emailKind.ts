// What the shop writes to customers about. "CONFIRMED" has none, because the customer has nothing to do or to wait for.
const ORDER_EMAILS = [
  "ORDER_PLACED",
  "ORDER_SHIPPED",
  "ORDER_OUT_FOR_DELIVERY",
  "ORDER_DELIVERED",
  "ORDER_CANCELLED",
  "ORDER_REFUNDED",
] as const;
const RETURN_EMAILS = [
  "RETURN_REQUESTED",
  "RETURN_APPROVED",
  "RETURN_REJECTED",
  "RETURN_SHIPPED",
  "RETURN_REFUNDED",
] as const;
const ACCOUNT_EMAILS = ["CONFIRM_EMAIL", "PASSWORD_RESET", "PASSWORD_CHANGED"] as const;
const EMAIL_KINDS = [...ORDER_EMAILS, ...RETURN_EMAILS, ...ACCOUNT_EMAILS] as const;

type OrderEmail = (typeof ORDER_EMAILS)[number];
type ReturnEmail = (typeof RETURN_EMAILS)[number];
type EmailKind = (typeof EMAIL_KINDS)[number];

export { EMAIL_KINDS };
export type { EmailKind, OrderEmail, ReturnEmail };
