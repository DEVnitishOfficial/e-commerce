import Category from "../models/category.model.js";
import Product from "../models/product.model.js";

const slugify = (name) =>
  name.toLowerCase().replace(/['’]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

// Takes names from top to bottom, such as ["Men", "Clothing", "Kurtas"], and creates the missing ones.
const findOrCreateCategory = async (names) => {
  let parent = null;
  for (const [index, name] of names.entries()) {
    const path = parent ? `${parent.path}/${slugify(name)}` : slugify(name);
    parent = await Category.findOneAndUpdate(
      { path },
      { $setOnInsert: { name, level: index + 1, parentCategory: parent?._id } },
      { upsert: true, returnDocument: "after" }
    );
  }
  return parent;
};

// The category itself and everything below it. "men" also finds products in "men/clothing/kurtas".
const findCategoryIds = async (path) => {
  const categories = await Category.find({
    $or: [{ path }, { path: { $regex: `^${path}/` } }],
  }).select("_id");
  return categories.map(({ _id }) => _id);
};

// The menu: a tree that leaves out categories without products.
const getCategoryTree = async () => {
  const [categories, usedIds] = await Promise.all([
    Category.find().sort({ name: 1 }).lean(),
    Product.distinct("category", { deletedAt: null }),
  ]);
  const used = new Set(usedIds.map(String));

  const childrenOf = (parentId) =>
    categories
      .filter(({ parentCategory }) => String(parentCategory ?? "") === parentId)
      .map(({ _id, name, path }) => ({ _id, name, path, children: childrenOf(String(_id)) }))
      .filter(({ _id, children }) => children.length > 0 || used.has(String(_id)));
  return childrenOf("");
};

export { slugify, findOrCreateCategory, findCategoryIds, getCategoryTree };
