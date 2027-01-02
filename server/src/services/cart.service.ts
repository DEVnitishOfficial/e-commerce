import mongoose, { type Types } from "mongoose";
import Cart, { type CartDocument } from "../models/cart.model.ts";
import type { Order } from "../models/order.model.ts";
import Product, { type Product as ProductFields } from "../models/product.model.ts";
import AppError from "../utils/AppError.ts";
import type { DbSession, Id } from "../utils/types.ts";
import { MAX_ITEMS, type CartItemChange, type JoinBag, type NewCartItem, type VisitorBag } from "../validation/cart.schema.ts";
import { checkCoupon, listBagOffers, priceCoupon } from "./coupon.service.ts";

const MAX_QUANTITY = 10;
/** Enough for four full bags. */
const MAX_JOINED_KEYS = 200;

const createCart = (userId: Id, session: DbSession) => new Cart({ user: userId }).save({ session });

const loadCart = async (userId: Id, session: DbSession = null) => {
  const cart = await Cart.findOne({ user: userId }).session(session);
  if (!cart) throw new AppError(404, "Cart not found");
  return cart;
};

// Stock of one size, or null when the product or the size is no longer sold.
const stockOf = (product: ProductFields | null | undefined, sizeName: string) => {
  if (!product || product.deletedAt) return null;
  return product.sizes.find(({ name }) => name === sizeName)?.quantity ?? null;
};

type BagIssue = "UNAVAILABLE" | "OUT_OF_STOCK" | "NOT_ENOUGH_STOCK";

const findIssue = (stock: number | null, quantity: number): BagIssue | null => {
  if (stock === null) return "UNAVAILABLE";
  if (stock === 0) return "OUT_OF_STOCK";
  return stock < quantity ? "NOT_ENOUGH_STOCK" : null;
};

type CartItem = CartDocument["items"][number];

const toPublicItem = (
  { _id, size, quantity, seenPrice, product: productId }: CartItem,
  product: (ProductFields & { _id: Types.ObjectId }) | undefined
) => {
  const stock = stockOf(product, size);
  return {
    _id,
    /** Only the id is left when the product was deleted completely. */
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
    /** For the whole quantity. */
    price: (product?.price ?? 0) * quantity,
    discountedPrice: (product?.discountedPrice ?? 0) * quantity,
    /** The old price of one, when it changed since the customer last changed this item. */
    previousPrice: product && seenPrice !== product.discountedPrice ? (seenPrice ?? null) : null,
    issue: findIssue(stock, quantity),
  };
};

type PublicItem = ReturnType<typeof toPublicItem>;
/** Without an issue, the product is there. */
type BuyableItem = PublicItem & { issue: null; product: { title: string } };

const isBuyable = (item: PublicItem): item is BuyableItem => item.issue === null;

const sum = (items: PublicItem[], field: "price" | "discountedPrice" | "quantity") =>
  items.reduce((total, item) => total + item[field], 0);

// Adds current prices and stock. The totals leave out items that cannot be bought right now.
const priceCart = async (cart: CartDocument, session: DbSession = null) => {
  const products = await Product.find({ _id: { $in: cart.items.map(({ product }) => product) } })
    .session(session)
    .lean();
  const byId = new Map(products.map((product) => [String(product._id), product]));
  const items = cart.items.map((item) => toPublicItem(item, byId.get(String(item.product))));

  const buyable = items.filter(isBuyable);
  const totalPrice = sum(buyable, "price");
  const salePrice = sum(buyable, "discountedPrice");
  const coupon = cart.couponCode ? await priceCoupon(cart.user, cart.couponCode, salePrice, session) : null;
  return {
    items,
    totalItems: sum(buyable, "quantity"),
    totalPrice,
    /** What the customer pays, after all discounts. */
    totalDiscountedPrice: salePrice - (coupon?.discount ?? 0),
    /** From reduced products only. The coupon comes on top. */
    discount: totalPrice - salePrice,
    /** The coupon in the bag. It can stop working, for example when the bag gets smaller. */
    coupon,
    canCheckout: items.length > 0 && buyable.length === items.length,
  };
};

const findUserCart = async (userId: Id) => priceCart(await loadCart(userId));

// If two requests change the same cart at once, MongoDB makes one of them start again with fresh data.
const changeCart = (userId: Id, change: (cart: CartDocument, session: DbSession) => unknown) =>
  mongoose.connection.transaction(async (session) => {
    const cart = await loadCart(userId, session);
    await change(cart, session);
    await cart.save({ session });
    return priceCart(cart, session);
  });

// Returns the product. "inCart" is how many the customer already had before adding more.
const checkQuantity = async (productId: Id, size: string, quantity: number, session: DbSession, inCart = 0) => {
  const product = await Product.findById(productId).session(session);
  const stock = stockOf(product, size);
  if (!product || stock === null) throw new AppError(409, "This product or size is no longer available");
  if (stock === 0) throw new AppError(409, "This size is out of stock");
  if (quantity > MAX_QUANTITY) throw new AppError(409, `You can buy up to ${MAX_QUANTITY} of each item`);
  if (quantity > stock) {
    const reason = inCart ? `, and you already have ${inCart} in your bag` : "";
    throw new AppError(409, `Only ${stock} left in stock${reason}`);
  }
  return product;
};

const findItem = (cart: CartDocument, itemId: Id) => {
  const item = cart.items.id(itemId);
  if (!item) throw new AppError(404, "Cart item not found");
  return item;
};

const addCartItem = (userId: Id, { productId, size, quantity }: NewCartItem) =>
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

const updateCartItem = (userId: Id, itemId: Id, { quantity }: CartItemChange) =>
  changeCart(userId, async (cart, session) => {
    const item = findItem(cart, itemId);
    const { discountedPrice: seenPrice } = await checkQuantity(item.product, item.size, quantity, session);
    item.set({ quantity, seenPrice });
  });

const removeCartItem = (userId: Id, itemId: Id) =>
  changeCart(userId, (cart) => {
    findItem(cart, itemId).deleteOne();
  });

// The price of the bag before its coupon.
const salePriceOf = async (cart: CartDocument, session: DbSession = null) => {
  const { totalPrice, discount } = await priceCart(cart, session);
  return totalPrice - discount;
};

const applyCoupon = (userId: Id, code: string) =>
  changeCart(userId, async (cart, session) => {
    if (!cart.items.length) throw new AppError(409, "Put something in your bag first");
    await checkCoupon(userId, code, await salePriceOf(cart, session), session);
    cart.set({ couponCode: code });
  });

const removeCoupon = (userId: Id) => changeCart(userId, (cart) => cart.set({ couponCode: null }));

const findBagOffers = async (userId: Id) => listBagOffers(userId, await salePriceOf(await loadCart(userId)));

// Puts back what was ordered but never paid. What the customer has put in the bag since then stays as it is.
const returnToCart = async ({ user, items, coupon }: Pick<Order, "user" | "items" | "coupon">, session: DbSession) => {
  const cart = await Cart.findOne({ user }).session(session);
  if (!cart) return;
  if (coupon && !cart.couponCode) cart.set({ couponCode: coupon.code });
  for (const { product, size, quantity, unitDiscountedPrice: seenPrice } of items) {
    const isThere = cart.items.some((item) => item.product.equals(product) && item.size === size);
    if (!isThere && cart.items.length < MAX_ITEMS) cart.items.push({ product, size, quantity, seenPrice });
  }
  await cart.save({ session });
};

const toCartItem = ({ productId, size, quantity, seenPrice }: VisitorBag["items"][number]) => ({
  product: productId,
  size,
  quantity,
  seenPrice,
});

// The bag of someone who is not logged in. Nothing is saved: their browser keeps it.
const priceVisitorBag = ({ items }: VisitorBag) => priceCart(new Cart({ items: items.map(toCartItem) }));

// Puts what a visitor chose into their own bag after logging in. Each choice joins only once, even when it is
// sent again after a lost answer. Of two quantities, the larger one counts. Stock is not checked here, because the bag already
// shows what cannot be bought. Leaving it out would look as if it was lost.
const joinVisitorBag = (userId: Id, { items }: JoinBag) =>
  changeCart(userId, async (cart, session) => {
    const newItems = items.filter(({ key }) => !cart.joinedKeys.includes(key));
    const productIds = newItems.map(({ productId }) => productId);
    const known = new Set((await Product.distinct("_id", { _id: { $in: productIds } }).session(session)).map(String));
    for (const item of newItems.filter(({ productId }) => known.has(productId))) {
      const quantity = Math.min(item.quantity, MAX_QUANTITY);
      const existing = cart.items.find(({ product, size }) => product.equals(item.productId) && size === item.size);
      if (existing) existing.set({ quantity: Math.max(existing.quantity, quantity) });
      else if (cart.items.length < MAX_ITEMS) cart.items.push(toCartItem({ ...item, quantity }));
    }
    cart.set({ joinedKeys: [...cart.joinedKeys, ...newItems.map(({ key }) => key)].slice(-MAX_JOINED_KEYS) });
  });

const emptyCart = { items: [], couponCode: null };
const clearCart = (userId: Id) => changeCart(userId, (cart) => cart.set(emptyCart));

export type { BagIssue, BuyableItem };
export {
  isBuyable,
  emptyCart,
  createCart,
  loadCart,
  priceCart,
  returnToCart,
  findUserCart,
  priceVisitorBag,
  joinVisitorBag,
  addCartItem,
  updateCartItem,
  removeCartItem,
  clearCart,
  applyCoupon,
  removeCoupon,
  findBagOffers,
};
