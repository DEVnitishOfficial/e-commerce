import WishlistItem from "../models/wishlist.model.ts";
import AppError from "../utils/AppError.ts";
import { skipTo, toPage } from "../utils/page.ts";
import type { Id } from "../utils/types.ts";
import type { PageRequest } from "../validation/common.ts";
import { CATEGORY_FIELDS, findProductById, toPublicProduct, type ShownProduct } from "./product.service.ts";

const MAX_PRODUCTS = 200;

// The website needs all of them at once, to fill the hearts of saved products on every page.
const listSavedIds = async (userId: Id) => {
  const items = await WishlistItem.find({ user: userId }).sort({ _id: -1 }).select("product").lean();
  return items.map(({ product }) => String(product));
};

const toPublicItem = (product: ShownProduct, seenPrice: number) => ({
  product: toPublicProduct(product),
  /** False when the shop has taken it out of sale. Its page does not exist then. */
  isOnSale: !product.deletedAt,
  /** What it cost when it was saved. Null unless it is cheaper now. */
  previousPrice: product.discountedPrice < seenPrice ? seenPrice : null,
});

// The last saved one first. Products that are no longer sold stay in the list, so nothing disappears silently.
const listWishlist = async (userId: Id, page: PageRequest) => {
  const filter = { user: userId };
  const [items, totalItems] = await Promise.all([
    WishlistItem.find(filter)
      .sort({ _id: -1 })
      .skip(skipTo(page))
      .limit(page.pageSize)
      .populate<{ product: ShownProduct | null }>({
        path: "product",
        populate: { path: "category", select: CATEGORY_FIELDS },
      })
      .lean(),
    WishlistItem.countDocuments(filter),
  ]);
  // The shop never deletes a product completely. Someone could, in the database.
  const content = items.flatMap(({ product, seenPrice }) => (product ? [toPublicItem(product, seenPrice)] : []));
  return toPage(content, totalItems, page);
};

// Saving twice is the same as once, and keeps the first price. Gives back all saved ids.
const saveProduct = async (userId: Id, productId: Id) => {
  const item = { user: userId, product: productId };
  if (await WishlistItem.exists(item)) return listSavedIds(userId);
  const { discountedPrice: seenPrice } = await findProductById(productId);
  // Only keeps the list from growing without end. One more, from two requests at the same moment, does no harm.
  if ((await WishlistItem.countDocuments({ user: userId })) >= MAX_PRODUCTS) {
    throw new AppError(409, `Your wishlist can hold up to ${MAX_PRODUCTS} products. Remove some first`);
  }
  await WishlistItem.updateOne(item, { $setOnInsert: { seenPrice } }, { upsert: true });
  return listSavedIds(userId);
};

const removeProduct = async (userId: Id, productId: Id) => {
  await WishlistItem.deleteOne({ user: userId, product: productId });
  return listSavedIds(userId);
};

export { listSavedIds, listWishlist, saveProduct, removeProduct };
