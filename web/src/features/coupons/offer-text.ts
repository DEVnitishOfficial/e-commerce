import type { Bag, Offer } from "@/lib/api/types";
import { formatDate, formatPrice } from "../../lib/format.ts";

/** Such as "10% off, up to ₹500". */
export const offerTitle = ({ kind, value, maxDiscount }: Offer) => {
  if (kind === "AMOUNT") return `${formatPrice(value)} off`;
  return maxDiscount === null
    ? `${value}% off`
    : `${value}% off, up to ${formatPrice(maxDiscount)}`;
};

/** Such as "On orders of ₹4,999 or more, until 31 January 2027". */
export const offerTerms = ({ minTotal, endsOn, isFirstOrderOnly }: Offer) => {
  const order = isFirstOrderOnly ? "your first order" : minTotal ? "orders" : "every order";
  const least = minTotal ? ` of ${formatPrice(minTotal)} or more` : "";
  const end = endsOn ? `, until ${formatDate(endsOn)}` : "";
  return `On ${order}${least}${end}`;
};

/** Why the coupon in the bag saves nothing, and what helps. "salePrice" is the price of the bag without it. */
export const couponProblem = (
  { issue, offer }: NonNullable<Bag["coupon"]>,
  salePrice: number,
): string | null => {
  switch (issue) {
    case null:
      return null;
    case "MIN_TOTAL":
      return `Add items worth ${formatPrice((offer?.minTotal ?? 0) - salePrice)} more to use it.`;
    case "EXPIRED":
      return "It has expired.";
    case "USED_UP":
      return "It has been used up.";
    case "NOT_FIRST_ORDER":
      return "It is only for a first order.";
    case "ALREADY_USED":
      return "You have already used it.";
    case "UNKNOWN":
      return "It is no longer available.";
  }
};
