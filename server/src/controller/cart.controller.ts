import { currentUser } from "../middleware/authenticate.ts";
import {
  addCartItem,
  clearCart,
  findUserCart,
  removeCartItem,
  updateCartItem,
} from "../services/cart.service.ts";
import asyncHandler from "../utils/asyncHandler.ts";
import sendSuccess from "../utils/sendSuccess.ts";
import type { ApiRequest, WithId } from "../utils/types.ts";
import type { CartItemChange, NewCartItem } from "../validation/cart.schema.ts";

// Every change returns the whole updated cart, so the website does not have to ask for it again.
const findUserCarts = asyncHandler(async (req, res) => {
  sendSuccess(res, { message: "Cart fetched", data: await findUserCart(currentUser(req)._id) });
});

const addCartItems = asyncHandler(async (req: ApiRequest<unknown, NewCartItem>, res) => {
  sendSuccess(res, { message: "Item added to cart", data: await addCartItem(currentUser(req)._id, req.body) });
});

const updateCartItems = asyncHandler(async (req: ApiRequest<WithId, CartItemChange>, res) => {
  const cart = await updateCartItem(currentUser(req)._id, req.params.id, req.body);
  sendSuccess(res, { message: "Cart item updated", data: cart });
});

const removeCartItems = asyncHandler(async (req: ApiRequest<WithId>, res) => {
  sendSuccess(res, { message: "Cart item removed", data: await removeCartItem(currentUser(req)._id, req.params.id) });
});

const emptyCart = asyncHandler(async (req, res) => {
  sendSuccess(res, { message: "Cart emptied", data: await clearCart(currentUser(req)._id) });
});

export { findUserCarts, addCartItems, updateCartItems, removeCartItems, emptyCart };
