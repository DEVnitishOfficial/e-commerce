import { z } from "zod";
import { objectId, sizeName } from "./common.ts";

const quantity = z.number().int("must be a whole number").min(1, "must be at least 1").max(1000);

const addCartItemSchema = z.object({ productId: objectId, size: sizeName, quantity: quantity.default(1) });
const updateCartItemSchema = z.object({ quantity });

export { addCartItemSchema, updateCartItemSchema };

export type NewCartItem = z.infer<typeof addCartItemSchema>;
export type CartItemChange = z.infer<typeof updateCartItemSchema>;
