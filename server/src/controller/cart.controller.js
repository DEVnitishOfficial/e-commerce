import {
  addCartItem,
  clearCart,
  findUserCart,
  removeCartItem,
  updateCartItem,
} from "../services/cart.service.js";
import asyncHandler from "../utils/asyncHandler.js";
import sendSuccess from "../utils/sendSuccess.js";

// Every change returns the whole updated cart, so the website does not have to ask for it again.
const findUserCarts = asyncHandler(async (req, res) => {
  sendSuccess(res, { message: "Cart fetched", data: await findUserCart(req.user._id) });
});

const addCartItems = asyncHandler(async (req, res) => {
  sendSuccess(res, { message: "Item added to cart", data: await addCartItem(req.user._id, req.body) });
});

const updateCartItems = asyncHandler(async (req, res) => {
  const cart = await updateCartItem(req.user._id, req.params.id, req.body);
  sendSuccess(res, { message: "Cart item updated", data: cart });
});

const removeCartItems = asyncHandler(async (req, res) => {
  sendSuccess(res, { message: "Cart item removed", data: await removeCartItem(req.user._id, req.params.id) });
});

const emptyCart = asyncHandler(async (req, res) => {
  sendSuccess(res, { message: "Cart emptied", data: await clearCart(req.user._id) });
});

export { findUserCarts, addCartItems, updateCartItems, removeCartItems, emptyCart };
