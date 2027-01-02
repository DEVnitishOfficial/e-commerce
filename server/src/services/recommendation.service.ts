import mongoose, { type QueryFilter, type Types } from "mongoose";
import type { Category } from "../models/category.model.ts";
import Order from "../models/order.model.ts";
import Product, { type Product as ProductFields } from "../models/product.model.ts";
import { findCategoryIds } from "./category.service.ts";
import { CATEGORY_FIELDS, toPublicProduct } from "./product.service.ts";

type WithCategory = { category: Pick<Category, "name" | "path"> & { _id: Types.ObjectId } };
type Seed = { path: string; price: number };

// One row on a page.
const ROW = 12;
// Only the newest of what a customer looked at counts. What they wanted last week can be something else.
const SEEDS = 5;
// The newest orders say enough, so a product that sells well does not get slower every month.
const ORDERS = 500;
// With a single customer, the list would show what that person ordered.
const MIN_CUSTOMERS = 2;

const ON_SALE: QueryFilter<ProductFields> = { deletedAt: null, quantity: { $gt: 0 } };

/** Products in the order of the ids. What is no longer sold is left out. */
const getProductsByIds = async (ids: string[], filter: QueryFilter<ProductFields> = { deletedAt: null }) => {
  const products = await Product.find({ ...filter, _id: { $in: ids } })
    .populate<WithCategory>("category", CATEGORY_FIELDS)
    .lean();
  const byId = new Map(products.map((product) => [String(product._id), product]));
  return ids.flatMap((id) => {
    const product = byId.get(id);
    return product ? [toPublicProduct(product)] : [];
  });
};

/** The same kind of product first, then the wider category. Within each, the closest price comes first. */
const findLikeOne = async ({ path, price }: Seed, excluded: Types.ObjectId[]) => {
  const names = path.split("/");
  const found: Types.ObjectId[] = [];
  for (let depth = names.length; depth > 0 && found.length < ROW; depth--) {
    const categories = await findCategoryIds(names.slice(0, depth).join("/"));
    const next = await Product.aggregate<{ _id: Types.ObjectId }>([
      { $match: { ...ON_SALE, category: { $in: categories }, _id: { $nin: [...excluded, ...found] } } },
      { $project: { distance: { $abs: { $subtract: ["$discountedPrice", price] } } } },
      { $sort: { distance: 1, _id: 1 } },
      { $limit: ROW - found.length },
    ]);
    found.push(...next.map(({ _id }) => _id));
  }
  return found.map(String);
};

/** Products like the given ones, and none of the given ones. The first ids count, so send the newest first. */
const getSimilarProducts = async (ids: string[]) => {
  const newest = ids.slice(0, SEEDS);
  // A product that is no longer sold still says what the customer likes.
  const products = await Product.find({ _id: { $in: newest } })
    .select("discountedPrice category")
    .populate<WithCategory>("category", CATEGORY_FIELDS)
    .lean();
  const excluded = ids.map((id) => new mongoose.Types.ObjectId(id));
  const lists = await Promise.all(
    newest.map((id) => {
      const product = products.find(({ _id }) => String(_id) === id);
      return product ? findLikeOne({ path: product.category.path, price: product.discountedPrice }, excluded) : [];
    })
  );
  // The best of each list, then the second best of each, so every product has its turn.
  const inTurns = Array.from({ length: ROW }, (_, place) => lists.flatMap((list) => list[place] ?? [])).flat();
  return getProductsByIds([...new Set(inTurns)].slice(0, ROW), ON_SALE);
};

/** What different customers ordered together with this product, the most frequent first. */
const getAlsoBought = async (id: string) => {
  const product = new mongoose.Types.ObjectId(id);
  const together = await Order.aggregate<{ _id: Types.ObjectId }>([
    { $match: { "items.product": product, status: { $nin: ["PENDING", "CANCELLED"] } } },
    { $sort: { createdAt: -1 } },
    { $limit: ORDERS },
    { $unwind: "$items" },
    { $match: { "items.product": { $ne: product } } },
    { $group: { _id: "$items.product", customers: { $addToSet: "$user" } } },
    { $project: { customers: { $size: "$customers" } } },
    { $match: { customers: { $gte: MIN_CUSTOMERS } } },
    { $sort: { customers: -1, _id: 1 } },
    // Some of them may be sold out or hidden by now. They must not use up the places in the row.
    {
      $lookup: {
        from: Product.collection.name,
        localField: "_id",
        foreignField: "_id",
        pipeline: [{ $match: ON_SALE }, { $project: { _id: 1 } }],
        as: "onSale",
      },
    },
    { $match: { onSale: { $ne: [] } } },
    { $limit: ROW },
  ]);
  return getProductsByIds(together.map(({ _id }) => String(_id)), ON_SALE);
};

export { getProductsByIds, getSimilarProducts, getAlsoBought };
