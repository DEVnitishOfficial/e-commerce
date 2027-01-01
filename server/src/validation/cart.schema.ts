import { z } from "zod";
import { objectId, sizeName } from "./common.ts";

/** Different items in one bag. */
const MAX_ITEMS = 50;

const quantity = z.number().int("must be a whole number").min(1, "must be at least 1").max(1000);

const addCartItemSchema = z.object({ productId: objectId, size: sizeName, quantity: quantity.default(1) });
const updateCartItemSchema = z.object({ quantity });
// A bag that a visitor's browser keeps. "seenPrice" is only for telling them that the price changed.
const visitorBagSchema = z.object({
  items: z
    .array(z.object({ productId: objectId, size: sizeName, quantity, seenPrice: z.number().min(0).max(1e9).optional() }))
    .max(MAX_ITEMS),
});

export { MAX_ITEMS, addCartItemSchema, updateCartItemSchema, visitorBagSchema };

export type NewCartItem = z.infer<typeof addCartItemSchema>;
export type CartItemChange = z.infer<typeof updateCartItemSchema>;
export type VisitorBag = z.infer<typeof visitorBagSchema>;
