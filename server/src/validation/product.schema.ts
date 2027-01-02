import { z } from "zod";
import slugify from "../utils/slugify.ts";
import { objectId, paginationSchema, sizeName } from "./common.ts";

const text = (min: number, max: number) => z.string().trim().min(min).max(max);
const rupees = z.number().int("must be in whole rupees").min(1).max(10_000_000);

// Only https, so a link can never run a script.
const photo = z.url({ protocol: /^https$/, error: "must be an https link" }).max(2000);

const fields = {
  title: text(3, 200),
  description: text(10, 5000),
  brand: text(1, 100),
  color: text(1, 50),
  imageUrl: photo,
  images: z.array(photo).max(8),
  price: rupees,
  discountedPrice: rupees,
  sizes: z
    .array(z.strictObject({ name: sizeName, quantity: z.number().int().min(0).max(100_000) }))
    .min(1, "needs at least one size")
    .max(30)
    .refine((sizes) => new Set(sizes.map(({ name }) => name)).size === sizes.length, "has the same size twice"),
  category: z
    .array(text(1, 50).refine((name) => slugify(name), "must contain letters or digits"))
    .length(3, "must have three names, such as Men, Clothing, Kurtas"),
};

const createProductSchema = z
  .strictObject({ ...fields, images: fields.images.default([]), discountedPrice: rupees.optional() })
  .refine(({ price, discountedPrice }) => discountedPrice === undefined || discountedPrice <= price, {
    path: ["discountedPrice"],
    message: "cannot be higher than the price",
  });

const createProductsSchema = z.array(createProductSchema).min(1).max(100);

const updateProductSchema = z
  .strictObject({
    ...fields,
    // The stock the admin saw. If something was sold since then, the new sizes are refused.
    expectedSizes: z.array(z.strictObject({ name: z.string().max(20), quantity: z.number() })).max(30),
  })
  .partial()
  .refine(({ expectedSizes, ...changes }) => Object.keys(changes).length > 0, "Send at least one field to update");

// "?color=" counts as no filter.
const optional = <Schema extends z.ZodType>(schema: Schema) =>
  z.preprocess((value) => (value === "" ? undefined : value), schema.optional());
// "red,blue" becomes ["red", "blue"].
const list = z
  .string()
  .max(200)
  .transform((value) => value.split(",").map((item) => item.trim()).filter(Boolean))
  .pipe(z.array(z.string()).min(1));
const amount = z.coerce.number().min(0);

const filters = paginationSchema.extend({
  category: optional(
    z.string().toLowerCase().regex(/^[a-z0-9-]+(\/[a-z0-9-]+){0,2}$/, "must look like men/clothing/kurtas")
  ),
  color: optional(list),
  size: optional(list.transform((names) => names.map((name) => name.toUpperCase()))),
  minPrice: optional(amount),
  maxPrice: optional(amount),
  minDiscount: optional(amount.max(100)),
  stock: optional(z.enum(["in_stock", "out_of_stock"])),
  sort: optional(z.enum(["newest", "price_low", "price_high", "discount"])).transform((sort) => sort ?? "newest"),
});
const checkPriceRange = <Schema extends z.ZodType<{ minPrice?: number; maxPrice?: number }>>(schema: Schema) =>
  schema.refine(({ minPrice, maxPrice }) => minPrice === undefined || maxPrice === undefined || minPrice <= maxPrice, {
    path: ["minPrice"],
    message: "cannot be higher than maxPrice",
  });

const shopProductsSchema = paginationSchema.extend({
  group: optional(z.enum(["ON_SALE", "LOW_STOCK", "SOLD_OUT", "HIDDEN"])),
  query: optional(text(2, 100)),
});

const listProductsSchema = checkPriceRange(filters);
const searchProductsSchema = checkPriceRange(filters.extend({ query: text(2, 100) }));
const filterValuesSchema = checkPriceRange(filters.extend({ query: optional(text(2, 100)) }));

// "id1,id2", each of them once. More than any row on the website needs.
const MAX_IDS = 24;
const productIdsSchema = z.object({
  ids: z
    .string()
    .max(MAX_IDS * 25)
    .transform((ids) => [...new Set(ids.split(",").map((id) => id.trim().toLowerCase()))])
    .pipe(z.array(objectId).min(1).max(MAX_IDS)),
});
const productIdSchema = z.object({ id: objectId });

export {
  productIdsSchema,
  productIdSchema,
  createProductSchema,
  createProductsSchema,
  updateProductSchema,
  listProductsSchema,
  searchProductsSchema,
  filterValuesSchema,
  shopProductsSchema,
};

export type ProductIds = z.infer<typeof productIdsSchema>;
export type NewProduct = z.infer<typeof createProductSchema>;
export type ProductChanges = z.infer<typeof updateProductSchema>;
export type ProductQuery = z.infer<typeof filterValuesSchema>;
export type ShopProductQuery = z.infer<typeof shopProductsSchema>;
