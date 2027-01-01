import type { Bag, BagItem, Offer } from "@/lib/api/types";

/** Zero removes the item. */
export type BagChange = { itemId: string; quantity: number };

const total = (items: BagItem[], field: "price" | "discountedPrice" | "quantity") =>
  items.reduce((sum, item) => sum + item[field], 0);

const withQuantity = (item: BagItem, quantity: number): BagItem => ({
  ...item,
  quantity,
  price: (item.price / item.quantity) * quantity,
  discountedPrice: (item.discountedPrice / item.quantity) * quantity,
  issue: item.issue === "NOT_ENOUGH_STOCK" && quantity <= item.maxQuantity ? null : item.issue,
});

const savingOf = ({ kind, value, maxDiscount }: Offer, salePrice: number) =>
  kind === "AMOUNT"
    ? value
    : Math.min(Math.floor((salePrice * value) / 100), maxDiscount ?? Infinity);

/** A bag that gets bigger or smaller can only change whether it costs enough for the coupon. */
const withTotal = (coupon: Bag["coupon"], salePrice: number): Bag["coupon"] => {
  if (!coupon?.offer || (coupon.issue && coupon.issue !== "MIN_TOTAL")) return coupon;
  return salePrice < coupon.offer.minTotal
    ? { ...coupon, discount: 0, issue: "MIN_TOTAL" }
    : { ...coupon, discount: savingOf(coupon.offer, salePrice), issue: null };
};

/** What the bag costs before its coupon. */
export const salePriceOf = ({ totalPrice, discount }: Pick<Bag, "totalPrice" | "discount">) =>
  totalPrice - discount;

/**
 * The bag as it will be when the waiting changes are saved, so the customer sees them at once. The totals
 * follow the API's rules in cart.service.ts and coupon.service.ts, and its answer replaces them.
 */
export function applyChanges(bag: Bag, changes: BagChange[]): Bag {
  if (!changes.length) return bag;
  // Of several changes to one item, the last one counts.
  const wanted = new Map(changes.map(({ itemId, quantity }) => [itemId, quantity]));
  const items = bag.items
    .map((item) => withQuantity(item, wanted.get(item._id) ?? item.quantity))
    .filter(({ quantity }) => quantity > 0);
  const buyable = items.filter(({ issue }) => !issue);
  const totalPrice = total(buyable, "price");
  const salePrice = total(buyable, "discountedPrice");
  const coupon = withTotal(bag.coupon, salePrice);
  return {
    items,
    totalItems: total(buyable, "quantity"),
    totalPrice,
    totalDiscountedPrice: salePrice - (coupon?.discount ?? 0),
    discount: totalPrice - salePrice,
    coupon,
    canCheckout: items.length > 0 && buyable.length === items.length,
  };
}

/** Everything in the bag, also what cannot be bought right now. For the number in the header. */
export const countItems = (bag: Bag | undefined) => (bag ? total(bag.items, "quantity") : 0);
