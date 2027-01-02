import { z } from "zod";
import { objectId, sizeName } from "./common.ts";

/** Different items in one bag. */
const MAX_ITEMS = 50;

const quantity = z.number().int("must be a whole number").min(1, "must be at least 1").max(1000);

const addCartItemSchema = z.object({ productId: objectId, size: sizeName, quantity: quantity.default(1) });
const updateCartItemSchema = z.object({ quantity });
// A bag that a visitor's browser keeps. "seenPrice" is only for telling them that the price changed.
const visitorItem = z.object({
  productId: objectId,
  size: sizeName,
  quantity,
  seenPrice: z.number().min(0).max(1e9).optional(),
});
const visitorBagSchema = z.object({ items: z.array(visitorItem).max(MAX_ITEMS) });
// The browser gives each choice its own key, so the same choice never joins a bag twice.
const joinBagSchema = z.object({
  items: z
    .array(visitorItem.extend({ key: z.string().regex(/^[0-9a-f]{32}$/, "must be 32 characters from 0-9 and a-f") }))
    .max(MAX_ITEMS),
});

export { MAX_ITEMS, addCartItemSchema, updateCartItemSchema, visitorBagSchema, joinBagSchema };

export type NewCartItem = z.infer<typeof addCartItemSchema>;
export type CartItemChange = z.infer<typeof updateCartItemSchema>;
export type VisitorBag = z.infer<typeof visitorBagSchema>;
export type JoinBag = z.infer<typeof joinBagSchema>;
