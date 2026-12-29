import mongoose from "mongoose";
import Category from "../models/category.model.js";
import Product from "../models/product.model.js";
import AppError from "../utils/AppError.js";
import { findCategoryIds, findOrCreateCategory } from "./category.service.js";

const CATEGORY_FIELDS = "name path";

// "_id" is the last sort key, so products with equal prices never repeat or go missing between pages.
const SORTS = {
  newest: { createdAt: -1, _id: -1 },
  price_low: { discountedPrice: 1, _id: 1 },
  price_high: { discountedPrice: -1, _id: 1 },
  discount: { discountPercent: -1, _id: 1 },
};

// One decimal place, such as 4.3. A product without ratings has 0.
const averageOf = (total, count) => (count ? Math.round((total * 10) / count) / 10 : 0);

const toPublicProduct = (product) => ({
  _id: product._id,
  title: product.title,
  description: product.description,
  brand: product.brand,
  color: product.color,
  imageUrl: product.imageUrl,
  price: product.price,
  discountedPrice: product.discountedPrice,
  discountPercent: product.discountPercent,
  sizes: product.sizes,
  quantity: product.quantity,
  category: product.category,
  averageRating: averageOf(product.ratingTotal, product.ratingCount),
  ratingCount: product.ratingCount ?? 0,
  createdAt: product.createdAt,
});

// Worked out from the real values, so they can never disagree with the price or the sizes.
const calculatedFields = ({ price, discountedPrice, sizes }) => ({
  discountPercent: Math.floor(((price - discountedPrice) * 100) / price),
  quantity: sizes.reduce((total, size) => total + size.quantity, 0),
});

const createMultipleProduct = async (products) => {
  const documents = [];
  for (const { category, ...details } of products) {
    const { _id } = await findOrCreateCategory(category);
    const product = { ...details, discountedPrice: details.discountedPrice ?? details.price, category: _id };
    documents.push({ ...product, ...calculatedFields(product) });
  }
  // Either every product is saved or none is.
  const saved = await mongoose.connection.transaction((session) => Product.insertMany(documents, { session }));
  await Product.populate(saved, { path: "category", select: CATEGORY_FIELDS });
  return saved.map(toPublicProduct);
};

const createProduct = async (details) => (await createMultipleProduct([details]))[0];

const findActiveProduct = async (id) => {
  const product = await Product.findOne({ _id: id, deletedAt: null }).populate("category", CATEGORY_FIELDS);
  if (!product) throw new AppError(404, "Product not found");
  return product;
};

const findProductById = async (id) => toPublicProduct(await findActiveProduct(id));

const updateProduct = async (id, { category, ...changes }) => {
  const product = await findActiveProduct(id);
  product.set(changes);
  if (product.discountedPrice > product.price) {
    throw new AppError(400, "The discounted price cannot be higher than the price");
  }
  if (category) product.category = await findOrCreateCategory(category);

  // Stock is only written when the admin sends new sizes, so an edit cannot undo a sale.
  const { discountPercent, quantity } = calculatedFields(product);
  product.set({ discountPercent, ...(changes.sizes && { quantity }) });
  return toPublicProduct(await product.save());
};

const deleteProduct = async (id) => {
  const product = await Product.findOneAndUpdate({ _id: id, deletedAt: null }, { deletedAt: new Date() });
  if (!product) throw new AppError(404, "Product not found");
};

const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// Every word must match the start of a word in the title, brand, colour or category.
const searchFilter = async (query) => {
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

const getAllProducts = async (options) => {
  const { query, category, color, size, minPrice, maxPrice, minDiscount, stock, sort, pageNumber, pageSize } = options;
  const filter = { deletedAt: null };

  if (query) {
    const search = await searchFilter(query);
    if (!search) return { content: [], currentPage: pageNumber, totalPages: 0, totalItems: 0 };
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

  const [products, totalItems] = await Promise.all([
    Product.find(filter)
      .sort(SORTS[sort])
      .skip((pageNumber - 1) * pageSize)
      .limit(pageSize)
      .populate("category", CATEGORY_FIELDS)
      .lean(),
    Product.countDocuments(filter),
  ]);
  return {
    content: products.map(toPublicProduct),
    currentPage: pageNumber,
    totalPages: Math.ceil(totalItems / pageSize),
    totalItems,
  };
};

export {
  averageOf,
  createProduct,
  createMultipleProduct,
  findProductById,
  updateProduct,
  deleteProduct,
  getAllProducts,
};
