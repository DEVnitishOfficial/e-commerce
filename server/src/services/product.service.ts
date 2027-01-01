import mongoose, { type PipelineStage, type QueryFilter, type Types } from "mongoose";
import Category, { type Category as CategoryFields } from "../models/category.model.ts";
import Product, { type Product as ProductFields } from "../models/product.model.ts";
import AppError from "../utils/AppError.ts";
import escapeRegex from "../utils/escapeRegex.ts";
import { skipTo, toPage } from "../utils/page.ts";
import type { DbSession, Id } from "../utils/types.ts";
import type { PageRequest } from "../validation/common.ts";
import type { NewProduct, ProductChanges, ProductQuery, ShopProductQuery } from "../validation/product.schema.ts";
import { findCategoryIds, findOrCreateCategory } from "./category.service.ts";

const CATEGORY_FIELDS = "name path";
type WithCategory = { category: Pick<CategoryFields, "name" | "path"> & { _id: Types.ObjectId } };
type Size = { name: string; quantity: number };

/** A product with its category filled in, as a document or as plain data. */
type ShownProduct = Omit<ProductFields, "category" | "sizes"> & WithCategory & { _id: Types.ObjectId; sizes: Size[] };

// "_id" is the last sort key, so products with equal prices never repeat or go missing between pages.
const SORTS: Record<ProductQuery["sort"], Record<string, 1 | -1>> = {
  newest: { createdAt: -1, _id: -1 },
  price_low: { discountedPrice: 1, _id: 1 },
  price_high: { discountedPrice: -1, _id: 1 },
  discount: { discountPercent: -1, _id: 1 },
};

// One decimal place, such as 4.3. A product without ratings has 0.
const averageOf = (total: number, count: number) => (count ? Math.round((total * 10) / count) / 10 : 0);

const toPublicProduct = (product: ShownProduct) => ({
  _id: product._id,
  title: product.title,
  description: product.description,
  brand: product.brand,
  color: product.color,
  imageUrl: product.imageUrl,
  /** More photos, shown after imageUrl. */
  images: product.images ?? [],
  price: product.price,
  discountedPrice: product.discountedPrice,
  discountPercent: product.discountPercent,
  sizes: product.sizes.map(({ name, quantity }) => ({ name, quantity })),
  quantity: product.quantity,
  category: product.category,
  averageRating: averageOf(product.ratingTotal, product.ratingCount),
  ratingCount: product.ratingCount ?? 0,
  createdAt: product.createdAt,
});

// With what only the shop may see.
const toShopProduct = (product: ShownProduct) => ({
  ...toPublicProduct(product),
  /** When it was taken out of the shop. Null while it is on sale. */
  hiddenAt: product.deletedAt ?? null,
});

// Worked out from the real values, so they can never disagree with the price or the sizes.
type Priced = Pick<ShownProduct, "price" | "discountedPrice" | "sizes">;

const calculatedFields = ({ price, discountedPrice, sizes }: Priced) => ({
  discountPercent: Math.floor(((price - discountedPrice) * 100) / price),
  quantity: sizes.reduce((total, size) => total + size.quantity, 0),
});

const toDocument = (details: Omit<NewProduct, "category">, category: Types.ObjectId) => {
  const product = { ...details, discountedPrice: details.discountedPrice ?? details.price, category };
  return { ...product, ...calculatedFields(product) };
};

const createMultipleProduct = async (products: NewProduct[]) => {
  const documents: ReturnType<typeof toDocument>[] = [];
  for (const { category, ...details } of products) {
    documents.push(toDocument(details, (await findOrCreateCategory(category))._id));
  }
  // Either every product is saved or none is.
  const saved = await mongoose.connection.transaction((session) => Product.insertMany(documents, { session }));
  const shown = await Product.populate<WithCategory>(saved, { path: "category", select: CATEGORY_FIELDS });
  return shown.map(toShopProduct);
};

const createProduct = async (details: NewProduct) => (await createMultipleProduct([details]))[0];

const findActiveProduct = async (id: Id) => {
  const product = await Product.findOne({ _id: id, deletedAt: null }).populate<WithCategory>(
    "category",
    CATEGORY_FIELDS
  );
  if (!product) throw new AppError(404, "Product not found");
  return product;
};

const findProductById = async (id: Id) => toPublicProduct(await findActiveProduct(id));

// Also finds hidden products, which the shop can still change and put back on sale.
const findProductForShop = async (id: Id, session: DbSession = null) => {
  const product = await Product.findById(id).populate<WithCategory>("category", CATEGORY_FIELDS).session(session);
  if (!product) throw new AppError(404, "Product not found");
  return product;
};

const getShopProduct = async (id: Id) => toShopProduct(await findProductForShop(id));

const hasSameStock = (sizes: Size[], expected: Size[]) =>
  sizes.length === expected.length &&
  sizes.every(({ name, quantity }) => expected.some((size) => size.name === name && size.quantity === quantity));

// If an order takes stock while this runs, the transaction starts again and sees the new stock.
const updateProduct = (id: Id, { category, expectedSizes, ...changes }: ProductChanges) =>
  mongoose.connection.transaction(async (session) => {
    const product = await findProductForShop(id, session);
    if (changes.sizes && expectedSizes && !hasSameStock(product.sizes, expectedSizes)) {
      throw new AppError(409, "The stock changed in the meantime. Please check it again");
    }
    product.set(changes);
    if (product.discountedPrice > product.price) {
      throw new AppError(400, "The discounted price cannot be higher than the price");
    }
    if (category) product.category = await findOrCreateCategory(category);

    // Stock is only written when the admin sends new sizes, so an edit cannot undo a sale.
    const { discountPercent, quantity } = calculatedFields(product);
    product.set({ discountPercent, ...(changes.sizes && { quantity }) });
    await product.save({ session });
    return toShopProduct(product);
  });

const deleteProduct = async (id: Id) => {
  const product = await Product.findOneAndUpdate(
    { _id: id, deletedAt: null },
    { deletedAt: new Date() },
    { returnDocument: "after" }
  ).populate<WithCategory>("category", CATEGORY_FIELDS);
  if (!product) throw new AppError(404, "Product not found");
  return toShopProduct(product);
};

// Puts a hidden product back on sale. Doing it twice changes nothing.
const restoreProduct = async (id: Id) => {
  const product = await Product.findByIdAndUpdate(
    id,
    { deletedAt: null },
    { returnDocument: "after" }
  ).populate<WithCategory>("category", CATEGORY_FIELDS);
  if (!product) throw new AppError(404, "Product not found");
  return toShopProduct(product);
};

// Every word must match the start of a word in the title, brand, colour or category.
const searchFilter = async (query: string): Promise<QueryFilter<ProductFields> | null> => {
  const words = (query.toLowerCase().replace(/['’]/g, "").match(/[a-z0-9]+/g) ?? [])
    // Dropping a final "s" lets "kurtas" find "kurta".
    .map((word) => (word.length > 3 ? word.replace(/s$/, "") : word));
  if (!words.length) return null;

  return {
    $and: await Promise.all(
      words.map(async (word) => {
        const pattern = { $regex: `\\b${word}`, $options: "i" };
        const categories = await Category.find({ path: pattern }).distinct("_id");
        return {
          $or: [{ title: pattern }, { brand: pattern }, { color: pattern }, { category: { $in: categories } }],
        };
      })
    ),
  };
};

type ProductChoices = Omit<ProductQuery, "sort" | keyof PageRequest>;

// The database filter for the customer's choices, or null when the search text cannot match anything.
const buildFilter = async (choices: ProductChoices) => {
  const { query, category, color, size, minPrice, maxPrice, minDiscount, stock } = choices;
  const filter: QueryFilter<ProductFields> = { deletedAt: null };

  if (query) {
    const search = await searchFilter(query);
    if (!search) return null;
    Object.assign(filter, search);
  }
  if (category) filter.category = { $in: await findCategoryIds(category) };
  // "green" also finds "Light Green".
  if (color) filter.color = { $regex: `\\b(${color.map(escapeRegex).join("|")})\\b`, $options: "i" };
  if (size) {
    const inStock = stock === "in_stock" && { quantity: { $gt: 0 } };
    filter.sizes = { $elemMatch: { name: { $in: size }, ...inStock } };
  }
  if (minPrice !== undefined || maxPrice !== undefined) {
    filter.discountedPrice = {
      ...(minPrice !== undefined && { $gte: minPrice }),
      ...(maxPrice !== undefined && { $lte: maxPrice }),
    };
  }
  if (minDiscount !== undefined) filter.discountPercent = { $gte: minDiscount };
  if (stock) filter.quantity = stock === "in_stock" ? { $gt: 0 } : 0;
  return filter;
};

const listProducts = async <Shown>(
  filter: QueryFilter<ProductFields> | null,
  sort: ProductQuery["sort"],
  page: PageRequest,
  format: (product: ShownProduct) => Shown
) => {
  if (!filter) return toPage<Shown>([], 0, page);

  const [products, totalItems] = await Promise.all([
    Product.find(filter)
      .sort(SORTS[sort])
      .skip(skipTo(page))
      .limit(page.pageSize)
      .populate<WithCategory>("category", CATEGORY_FIELDS)
      .lean(),
    Product.countDocuments(filter),
  ]);
  return toPage(products.map(format), totalItems, page);
};

const getAllProducts = async ({ sort, pageNumber, pageSize, ...choices }: ProductQuery) =>
  listProducts(await buildFilter(choices), sort, { pageNumber, pageSize }, toPublicProduct);

// The groups on the shop's product page. A product with a few left in one size is low on stock,
// even when it has plenty of the other sizes. Keep the number in step with the website's shop-product.ts.
const LOW_STOCK = 2;
type ShopGroup = NonNullable<ShopProductQuery["group"]>;
const SHOP_GROUPS: Record<ShopGroup, QueryFilter<ProductFields>> = {
  ON_SALE: { deletedAt: null },
  LOW_STOCK: { deletedAt: null, quantity: { $gt: 0 }, "sizes.quantity": { $lte: LOW_STOCK } },
  SOLD_OUT: { deletedAt: null, quantity: 0 },
  HIDDEN: { deletedAt: { $ne: null } },
};

const getShopProducts = async ({ group, query, ...page }: ShopProductQuery) => {
  const search = query ? await searchFilter(query) : {};
  const filter = search && { ...(group && SHOP_GROUPS[group]), ...search };
  return listProducts(filter, "newest", page, toShopProduct);
};

const countShopProducts = async () => {
  const counts = await Promise.all(Object.values(SHOP_GROUPS).map((filter) => Product.countDocuments(filter)));
  const all = Object.keys(SHOP_GROUPS).map((group, index) => [group, counts[index]]);
  return Object.fromEntries(all) as Record<ShopGroup, number>;
};

/** Products on sale that are low or sold out in some size, with only those sizes. */
const findLowProducts = async () => {
  const products = await Product.find({ deletedAt: null, "sizes.quantity": { $lte: LOW_STOCK } })
    .select("title imageUrl sizes")
    .sort({ _id: 1 })
    .lean();
  return products.map(({ _id, title, imageUrl, sizes }) => ({
    _id,
    title,
    imageUrl,
    sizes: sizes
      .filter(({ quantity }) => quantity <= LOW_STOCK)
      .map(({ name, quantity }) => ({ name, quantity })),
  }));
};

// "Light Blue" and "Dark Blue" are both offered as "Blue". The filter finds them by the same word.
type Count = { _id: string; count: number };

const groupColors = (groups: Count[]) => {
  const wordsOf = (color: string) => color.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  const families = new Set(groups.flatMap(({ _id }) => wordsOf(_id).slice(-1)));
  return [...families].sort().map((family) => ({
    name: family.charAt(0).toUpperCase() + family.slice(1),
    count: groups.reduce((total, { _id, count }) => total + (wordsOf(_id).includes(family) ? count : 0), 0),
  }));
};

const LETTER_SIZES = ["XXS", "XS", "S", "M", "L", "XL", "XXL", "XXXL"];
// Letters from small to large, then numbers, then the rest, such as "ONE SIZE".
const sizeOrder = (name: string) => {
  if (LETTER_SIZES.includes(name)) return LETTER_SIZES.indexOf(name);
  return Number.isNaN(Number(name)) ? Infinity : 100 + Number(name);
};
const bySize = (a: { name: string }, b: { name: string }) => {
  const first = sizeOrder(a.name);
  const second = sizeOrder(b.name);
  return first === second ? a.name.localeCompare(b.name) : first - second;
};

/**
 * What can still be chosen in each filter, and how many products each choice would show.
 * Every filter ignores its own value, so someone who chose "Red" still sees the other colours.
 */
const getFilterValues = async (options: ProductQuery) => {
  const count = async <Row>(ignored: (keyof ProductChoices)[], ...stages: PipelineStage[]): Promise<Row[]> => {
    const filter = await buildFilter({ ...options, ...Object.fromEntries(ignored.map((key) => [key, undefined])) });
    return filter ? Product.aggregate([{ $match: filter }, ...stages]) : [];
  };
  const sizeInStock = options.stock === "in_stock" ? [{ $match: { "sizes.quantity": { $gt: 0 } } }] : [];

  const [categories, colors, sizes, [prices], [discounts]] = await Promise.all([
    count<{ path: string; count: number }>(
      ["category"],
      { $group: { _id: "$category", count: { $sum: 1 } } },
      { $lookup: { from: Category.collection.name, localField: "_id", foreignField: "_id", as: "category" } },
      { $unwind: "$category" },
      { $project: { _id: 0, path: "$category.path", count: 1 } },
      { $sort: { path: 1 } }
    ),
    count<Count>(["color"], { $group: { _id: "$color", count: { $sum: 1 } } }),
    count<{ name: string; count: number }>(
      ["size"],
      { $unwind: "$sizes" },
      ...sizeInStock,
      { $group: { _id: "$sizes.name", count: { $sum: 1 } } },
      { $project: { _id: 0, name: "$_id", count: 1 } }
    ),
    count<{ min: number; max: number }>(["minPrice", "maxPrice"], {
      $group: { _id: null, min: { $min: "$discountedPrice" }, max: { $max: "$discountedPrice" } },
    }),
    count<{ max: number }>(["minDiscount"], { $group: { _id: null, max: { $max: "$discountPercent" } } }),
  ]);

  return {
    categories,
    colors: groupColors(colors),
    sizes: sizes.sort(bySize),
    price: prices ? { min: prices.min, max: prices.max } : null,
    maxDiscount: discounts?.max ?? 0,
  };
};

export type { ShownProduct };
export {
  CATEGORY_FIELDS,
  toPublicProduct,
  averageOf,
  countShopProducts,
  findLowProducts,
  getShopProduct,
  getShopProducts,
  restoreProduct,
  createProduct,
  createMultipleProduct,
  findProductById,
  updateProduct,
  deleteProduct,
  getAllProducts,
  getFilterValues,
};
