import mongoose from "mongoose";
import Cart from "../models/cart.model.js";
import Product from "../models/product.model.js";
import AppError from "../utils/AppError.js";

const MAX_QUANTITY = 10;
const MAX_ITEMS = 50;

const createCart = async (user, session) => {
  const [cart] = await Cart.create([{ user: user._id }], { session });
  return cart;
};

const loadCart = async (userId, session = null) => {
  const cart = await Cart.findOne({ user: userId }).session(session);
  if (!cart) throw new AppError(404, "Cart not found");
  return cart;
};

// Stock of one size, or null when the product or the size is no longer sold.
const stockOf = (product, sizeName) => {
  if (!product || product.deletedAt) return null;
  return product.sizes.find(({ name }) => name === sizeName)?.quantity ?? null;
};

const findIssue = (stock, quantity) => {
  if (stock === null) return "UNAVAILABLE";
  if (stock === 0) return "OUT_OF_STOCK";
  return stock < quantity ? "NOT_ENOUGH_STOCK" : null;
};

const toPublicItem = ({ _id, size, quantity, seenPrice, product: productId }, product) => {
  const stock = stockOf(product, size);
  return {
    _id,
    product: product
      ? {
          _id: product._id,
          title: product.title,
          brand: product.brand,
          color: product.color,
          imageUrl: product.imageUrl,
          price: product.price,
          discountedPrice: product.discountedPrice,
          discountPercent: product.discountPercent,
        }
      : { _id: productId },
    size,
    quantity,
    maxQuantity: Math.min(stock ?? 0, MAX_QUANTITY),
    price: (product?.price ?? 0) * quantity,
    discountedPrice: (product?.discountedPrice ?? 0) * quantity,
    // Set only when the price of one is different now.
    previousPrice: product && seenPrice !== product.discountedPrice ? (seenPrice ?? null) : null,
    issue: findIssue(stock, quantity),
  };
};

const sum = (items, field) => items.reduce((total, item) => total + item[field], 0);

// Adds current prices and stock. The totals leave out items that cannot be bought right now.
const priceCart = async (cart, session = null) => {
  const products = await Product.find({ _id: { $in: cart.items.map(({ product }) => product) } })
    .session(session)
    .lean();
  const byId = new Map(products.map((product) => [String(product._id), product]));
  const items = cart.items.map((item) => toPublicItem(item, byId.get(String(item.product))));

  const buyable = items.filter(({ issue }) => !issue);
  const totalPrice = sum(buyable, "price");
  const totalDiscountedPrice = sum(buyable, "discountedPrice");
  return {
    items,
    totalItems: sum(buyable, "quantity"),
    totalPrice,
    totalDiscountedPrice,
    discount: totalPrice - totalDiscountedPrice,
    canCheckout: items.length > 0 && buyable.length === items.length,
  };
};

const findUserCart = async (userId, session = null) => priceCart(await loadCart(userId, session), session);

// If two requests change the same cart at once, MongoDB makes one of them start again with fresh data.
const changeCart = (userId, change) =>
  mongoose.connection.transaction(async (session) => {
    const cart = await loadCart(userId, session);
    await change(cart, session);
    await cart.save({ session });
    return priceCart(cart, session);
  });

// Returns the product. "inCart" is how many the customer already had before adding more.
const checkQuantity = async (productId, size, quantity, session, inCart = 0) => {
  const product = await Product.findById(productId).session(session);
  const stock = stockOf(product, size);
  if (stock === null) throw new AppError(409, "This product or size is no longer available");
  if (stock === 0) throw new AppError(409, "This size is out of stock");
  if (quantity > MAX_QUANTITY) throw new AppError(409, `You can buy up to ${MAX_QUANTITY} of each item`);
  if (quantity > stock) {
    const reason = inCart ? `, and you already have ${inCart} in your bag` : "";
    throw new AppError(409, `Only ${stock} left in stock${reason}`);
  }
  return product;
};

const findItem = (cart, itemId) => {
  const item = cart.items.id(itemId);
  if (!item) throw new AppError(404, "Cart item not found");
  return item;
};

const addCartItem = (userId, { productId, size, quantity }) =>
  changeCart(userId, async (cart, session) => {
    const existing = cart.items.find((item) => item.product.equals(productId) && item.size === size);
    if (!existing && cart.items.length >= MAX_ITEMS) {
      throw new AppError(409, `Your bag can hold up to ${MAX_ITEMS} different items`);
    }

    const inCart = existing?.quantity ?? 0;
    const newQuantity = inCart + quantity;
    const { discountedPrice: seenPrice } = await checkQuantity(productId, size, newQuantity, session, inCart);
    if (existing) existing.set({ quantity: newQuantity, seenPrice });
    else cart.items.push({ product: productId, size, quantity, seenPrice });
  });

const updateCartItem = (userId, itemId, { quantity }) =>
  changeCart(userId, async (cart, session) => {
    const item = findItem(cart, itemId);
    const { discountedPrice: seenPrice } = await checkQuantity(item.product, item.size, quantity, session);
    item.set({ quantity, seenPrice });
  });

const removeCartItem = (userId, itemId) =>
  changeCart(userId, (cart) => {
    findItem(cart, itemId).deleteOne();
  });

// Puts back what was ordered but never paid. What the customer has put in the bag since then stays as it is.
const returnToCart = async (userId, items, session) => {
  const cart = await Cart.findOne({ user: userId }).session(session);
  if (!cart) return;
  for (const { product, size, quantity, unitDiscountedPrice: seenPrice } of items) {
    const isThere = cart.items.some((item) => item.product.equals(product) && item.size === size);
    if (!isThere && cart.items.length < MAX_ITEMS) cart.items.push({ product, size, quantity, seenPrice });
  }
  await cart.save({ session });
};

const clearCart = (userId) =>
  changeCart(userId, (cart) => {
    cart.items = [];
  });

export {
  createCart,
  loadCart,
  priceCart,
  returnToCart,
  findUserCart,
  addCartItem,
  updateCartItem,
  removeCartItem,
  clearCart,
};
