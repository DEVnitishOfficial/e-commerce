import type { Types } from "mongoose";
import Category, { type CategoryDocument } from "../models/category.model.ts";
import Product from "../models/product.model.ts";
import slugify from "../utils/slugify.ts";

// Takes names from top to bottom, such as ["Men", "Clothing", "Kurtas"], and creates the missing ones.
const findOrCreateCategory = async (names: string[]) => {
  let parent = null as CategoryDocument | null;
  for (const [index, name] of names.entries()) {
    const path = parent ? `${parent.path}/${slugify(name)}` : slugify(name);
    parent = await Category.findOneAndUpdate(
      { path },
      { $setOnInsert: { name, level: index + 1, parentCategory: parent?._id } },
      { upsert: true, returnDocument: "after" }
    );
  }
  if (!parent) throw new Error("A category needs at least one name");
  return parent;
};

// The category itself and everything below it. "men" also finds products in "men/clothing/kurtas".
const findCategoryIds = async (path: string) => {
  const categories = await Category.find({
    $or: [{ path }, { path: { $regex: `^${path}/` } }],
  }).select("_id");
  return categories.map(({ _id }) => _id);
};

type CategoryNode = { _id: Types.ObjectId; name: string; path: string; children: CategoryNode[] };

// The menu: a tree that leaves out categories without products.
const getCategoryTree = async () => {
  const [categories, usedIds] = await Promise.all([
    Category.find().sort({ name: 1 }).lean(),
    Product.distinct("category", { deletedAt: null }),
  ]);
  const used = new Set(usedIds.map(String));

  const childrenOf = (parentId: string): CategoryNode[] =>
    categories
      .filter(({ parentCategory }) => String(parentCategory ?? "") === parentId)
      .map(({ _id, name, path }) => ({ _id, name, path, children: childrenOf(String(_id)) }))
      .filter(({ _id, children }) => children.length > 0 || used.has(String(_id)));
  return childrenOf("");
};

export { findOrCreateCategory, findCategoryIds, getCategoryTree };
