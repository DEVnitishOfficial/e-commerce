import { useSyncExternalStore } from "react";
import type { Bag, BagItem } from "@/lib/api/types";

/*
 * The bag of someone who is not logged in. Only their choices are kept in this browser. Prices and stock
 * come from the API each time, and the list joins the customer's own bag after logging in.
 */

export type VisitorItem = {
  productId: string;
  size: string;
  quantity: number;
  /** New for each choice. The API joins every choice only once with a customer's bag. */
  key?: string;
  /** What one cost when it was chosen, so the bag can say when that changed. */
  seenPrice?: number;
};

// The same limits as in the API. It refuses a longer list.
const MAX_ITEMS = 50;
const MAX_QUANTITY = 10;
export const VISITOR_BAG_KEY = "visitor-bag";

export const emptyBag: Bag = {
  items: [],
  totalItems: 0,
  totalPrice: 0,
  totalDiscountedPrice: 0,
  discount: 0,
  coupon: null,
  canCheckout: false,
};

/** A product in one size is in the list only once, so this can stand for an id. */
export const visitorItemId = ({ productId, size }: Pick<VisitorItem, "productId" | "size">) =>
  `${productId}:${size}`;

const isWhole = (value: unknown, from: number, to: number) =>
  Number.isInteger(value) && Number(value) >= from && Number(value) <= to;

// Anyone can change what is in the browser's storage. One damaged item must not block the whole bag.
const isItem = (value: unknown): value is VisitorItem => {
  if (typeof value !== "object" || value === null) return false;
  const { productId, size, quantity, seenPrice, key } = value as Record<string, unknown>;
  return (
    typeof productId === "string" &&
    /^[0-9a-f]{24}$/.test(productId) &&
    typeof key === "string" &&
    /^[0-9a-f]{32}$/.test(key) &&
    typeof size === "string" &&
    size.trim().length > 0 &&
    size.length <= 20 &&
    isWhole(quantity, 1, MAX_QUANTITY) &&
    (seenPrice === undefined ||
      (typeof seenPrice === "number" && seenPrice >= 0 && seenPrice <= 1e9))
  );
};

export const parseItems = (text: string | null): VisitorItem[] => {
  try {
    const list: unknown = JSON.parse(text ?? "[]");
    if (!Array.isArray(list)) return [];
    const items = new Map(list.filter(isItem).map((item) => [visitorItemId(item), item]));
    return [...items.values()].slice(0, MAX_ITEMS);
  } catch {
    return [];
  }
};

export type ListChange = (items: VisitorItem[]) => VisitorItem[];

export const addToList =
  ({ productId, size, quantity }: VisitorItem): ListChange =>
  (items) => {
    const id = visitorItemId({ productId, size });
    const isThere = items.some((item) => visitorItemId(item) === id);
    if (!isThere) return [...items, { productId, size, quantity }];
    return items.map((item) =>
      visitorItemId(item) === id ? { productId, size, quantity: item.quantity + quantity } : item,
    );
  };

/** Zero removes the item. */
export const setInList =
  (id: string, quantity: number): ListChange =>
  (items) =>
    items
      .map((item) =>
        visitorItemId(item) === id
          ? { productId: item.productId, size: item.size, quantity }
          : item,
      )
      .filter((item) => item.quantity > 0);

/** What is left after "sent" joined the customer's bag. Something may have been added in the meantime. */
export const withoutSent = (sent: VisitorItem[]): ListChange => {
  const gone = new Set(sent.map(({ key }) => key));
  return (items) => items.filter(({ key }) => !gone.has(key));
};

/** Why an item cannot be chosen like this. "inBag" is how many were there before adding more. */
export function problemWith(
  { issue, quantity, maxQuantity }: Pick<BagItem, "issue" | "quantity" | "maxQuantity">,
  inBag = 0,
) {
  if (issue === "UNAVAILABLE") return "This product or size is no longer available";
  if (issue === "OUT_OF_STOCK") return "This size is out of stock";
  if (quantity > MAX_QUANTITY) return `You can buy up to ${MAX_QUANTITY} of each item`;
  if (quantity <= maxQuantity) return undefined;
  const reason = inBag ? `, and you already have ${inBag} in your bag` : "";
  return `Only ${maxQuantity} left in stock${reason}`;
}

export const problemWithLength = (items: VisitorItem[]) =>
  items.length > MAX_ITEMS ? `Your bag can hold up to ${MAX_ITEMS} different items` : undefined;

const nobody: VisitorItem[] = [];
const listeners = new Set<() => void>();
let known: { text: string | null; items: VisitorItem[] } = { text: null, items: nobody };
// Storage can be switched off in the browser. The bag then lasts until the page is reloaded.
let isMemoryOnly = false;

/** The list of this moment, also when another tab has just changed it. */
export function visitorItems() {
  if (isMemoryOnly) return known.items;
  try {
    const text = localStorage.getItem(VISITOR_BAG_KEY);
    // The same list must stay the same object, or React would draw forever.
    if (text !== known.text) known = { text, items: parseItems(text) };
  } catch {
    isMemoryOnly = true;
  }
  return known.items;
}

export function changeVisitorItems(change: ListChange) {
  const items = change(visitorItems());
  const text = items.length ? JSON.stringify(items) : null;
  known = { text, items };
  try {
    if (text === null) localStorage.removeItem(VISITOR_BAG_KEY);
    else localStorage.setItem(VISITOR_BAG_KEY, text);
  } catch {
    isMemoryOnly = true;
  }
  for (const listener of listeners) listener();
}

/** Called when another tab changed the list. */
export function onOtherTabChange(listener: () => void) {
  const follow = ({ key }: StorageEvent) => {
    // "key" is null when all storage was cleared.
    if (key === VISITOR_BAG_KEY || key === null) listener();
  };
  window.addEventListener("storage", follow);
  return () => window.removeEventListener("storage", follow);
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  const stopFollowing = onOtherTabChange(listener);
  return () => {
    listeners.delete(listener);
    stopFollowing();
  };
};

export const useVisitorItems = () => useSyncExternalStore(subscribe, visitorItems, () => nobody);
