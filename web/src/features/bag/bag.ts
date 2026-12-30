export type BagIssue = "UNAVAILABLE" | "OUT_OF_STOCK" | "NOT_ENOUGH_STOCK";

export type BagProduct = {
  _id: string;
  title: string;
  brand: string;
  color: string;
  imageUrl: string;
  price: number;
  discountedPrice: number;
  discountPercent: number;
};

export type BagItem = {
  _id: string;
  /** Only the id is left when the product was deleted completely. */
  product: BagProduct | { _id: string; title?: undefined };
  size: string;
  quantity: number;
  maxQuantity: number;
  /** For the whole quantity. */
  price: number;
  discountedPrice: number;
  /** The old price of one, when it changed since the customer last changed this item. */
  previousPrice: number | null;
  issue: BagIssue | null;
};

export type Bag = {
  items: BagItem[];
  totalItems: number;
  totalPrice: number;
  totalDiscountedPrice: number;
  discount: number;
  canCheckout: boolean;
};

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

/**
 * The bag as it will be when the waiting changes are saved, so the customer sees them at once. The totals
 * follow the API's rules in server/src/services/cart.service.js, and its answer replaces them.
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
  const totalDiscountedPrice = total(buyable, "discountedPrice");
  return {
    items,
    totalItems: total(buyable, "quantity"),
    totalPrice,
    totalDiscountedPrice,
    discount: totalPrice - totalDiscountedPrice,
    canCheckout: items.length > 0 && buyable.length === items.length,
  };
}

/** Everything in the bag, also what cannot be bought right now. For the number in the header. */
export const countItems = (bag: Bag | undefined) => (bag ? total(bag.items, "quantity") : 0);
