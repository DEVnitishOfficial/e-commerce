import { z } from "zod";
import "../../lib/zod-setup.ts";
import type { ProductSize } from "../catalog/types.ts";
import type { ShopProduct } from "./shop-product.ts";

/** What the form's inputs hold. Numbers are texts until they are checked. */
export type ProductForm = {
  title: string;
  description: string;
  brand: string;
  color: string;
  /** The path of a category, such as "men/clothing/shirts", or newCategory. */
  category: string;
  department: string;
  group: string;
  type: string;
  price: string;
  /** Empty when there is no discount. */
  salePrice: string;
  /** The first photo is the main one. */
  photos: { url: string }[];
  sizes: { name: string; quantity: string }[];
};

export const NEW_CATEGORY = "new";
const newCategoryInputs = ["department", "group", "type"] as const;
export const MAX_PHOTOS = 9;
export const MAX_SIZES = 30;

export const emptyProduct: ProductForm = {
  title: "",
  description: "",
  brand: "",
  color: "",
  category: "",
  department: "",
  group: "",
  type: "",
  price: "",
  salePrice: "",
  photos: [{ url: "" }],
  sizes: [{ name: "", quantity: "" }],
};

export const toForm = (product: ShopProduct): ProductForm => ({
  ...emptyProduct,
  title: product.title,
  description: product.description,
  brand: product.brand,
  color: product.color,
  category: product.category.path,
  price: String(product.price),
  salePrice: product.discountedPrice < product.price ? String(product.discountedPrice) : "",
  photos: [product.imageUrl, ...product.images].map((url) => ({ url })),
  sizes: product.sizes.map(({ name, quantity }) => ({ name, quantity: String(quantity) })),
});

export const isHttps = (text: string) => URL.canParse(text) && new URL(text).protocol === "https:";

const text = (min: number, max: number, missing: string) =>
  z.string().trim().min(min, missing).max(max, `Use at most ${max} characters`);

/** Reads "1499" and "1,499". */
export const readNumber = (value: string) =>
  /^\d{1,3}(,\d{2,3})*$|^\d+$/.test(value.trim()) ? Number(value.replaceAll(",", "")) : undefined;

const isPrice = (value: string) => {
  const number = readNumber(value);
  return number !== undefined && number >= 1 && number <= 10_000_000;
};
const PRICE_HELP = "Enter whole rupees, such as 1499";

const isQuantity = (value: string) => {
  const number = readNumber(value);
  return number !== undefined && number <= 100_000;
};

// Only checked for a new category. The inputs are hidden otherwise, and so would be their mistakes.
const categoryName = z.string().trim();

/** The same rules as in the API, so mistakes show beside their inputs. */
export const productSchema = z
  .object({
    title: text(3, 200, "Enter a name with at least 3 characters"),
    description: text(10, 5000, "Describe the product in at least 10 characters"),
    brand: text(1, 100, "Enter the brand"),
    color: text(1, 50, "Enter the colour"),
    category: z.string().min(1, "Choose a category"),
    department: categoryName,
    group: categoryName,
    type: categoryName,
    price: z.string().refine(isPrice, PRICE_HELP),
    salePrice: z.string().refine((value) => !value.trim() || isPrice(value), PRICE_HELP),
    photos: z
      .array(
        z.object({
          url: z
            .string()
            .trim()
            .max(2000, "This link is too long")
            .refine(isHttps, "Enter a link that starts with https://"),
        }),
      )
      .min(1)
      .max(MAX_PHOTOS),
    sizes: z
      .array(
        z.object({
          name: text(1, 20, "Enter a size").transform((name) => name.toUpperCase()),
          quantity: z.string().refine(isQuantity, "Enter how many you have, such as 25"),
        }),
      )
      .min(1)
      .max(MAX_SIZES),
  })
  .superRefine(({ category, price, salePrice, sizes, ...rest }, context) => {
    const problem = (path: (string | number)[], message: string) =>
      context.addIssue({ code: "custom", path, message });

    if (category === NEW_CATEGORY) {
      for (const part of newCategoryInputs) {
        if (!/[a-z0-9]/i.test(rest[part])) problem([part], "Enter a name with letters or digits");
        if (rest[part].length > 50) problem([part], "Use at most 50 characters");
      }
    }
    if (isPrice(price) && (readNumber(salePrice) ?? 0) > (readNumber(price) ?? 0)) {
      problem(["salePrice"], "The sale price cannot be higher than the price");
    }
    for (const [index, { name }] of sizes.entries()) {
      if (sizes.findIndex((size) => size.name === name) < index) {
        problem(["sizes", index, "name"], "This size is already in the list");
      }
    }
  });

type Checked = z.output<typeof productSchema>;

const toSizes = (sizes: ProductForm["sizes"]): ProductSize[] =>
  sizes.map(({ name, quantity }) => ({ name, quantity: readNumber(quantity) ?? 0 }));

/** What the API gets for a new product. */
export const toNewProduct = (form: Checked) => ({
  title: form.title,
  description: form.description,
  brand: form.brand,
  color: form.color,
  // The API finds a category by its names, and the parts of a path are names in their simplest form.
  category:
    form.category === NEW_CATEGORY
      ? [form.department, form.group, form.type]
      : form.category.split("/"),
  price: readNumber(form.price),
  discountedPrice: readNumber(form.salePrice.trim() || form.price),
  imageUrl: form.photos[0]?.url,
  images: form.photos.slice(1).map(({ url }) => url),
  sizes: toSizes(form.sizes),
});

// Each part is saved together, because its inputs only make sense together.
const parts = {
  title: ["title"],
  description: ["description"],
  brand: ["brand"],
  color: ["color"],
  category: ["category", ...newCategoryInputs],
  price: ["price", "salePrice"],
  photos: ["photos"],
  sizes: ["sizes"],
} as const satisfies Record<string, readonly (keyof ProductForm)[]>;

const asText = (value: ProductForm[keyof ProductForm]) =>
  typeof value === "string"
    ? value
    : JSON.stringify(value.map((row) => ("url" in row ? row.url : [row.name, row.quantity])));

const isHiddenInput = (input: keyof ProductForm, { category }: ProductForm) =>
  category !== NEW_CATEGORY && newCategoryInputs.some((name) => name === input);

/** Leaves out the names of a new category that was typed but not chosen. */
export const changedInputs = (before: ProductForm, now: ProductForm) =>
  (Object.keys(before) as (keyof ProductForm)[]).filter(
    (input) => !isHiddenInput(input, now) && asText(before[input]) !== asText(now[input]),
  );

export type ProductChanges = Partial<ReturnType<typeof toNewProduct>> & {
  expectedSizes?: ProductSize[];
};

/**
 * Only what the admin changed, so this never undoes the work of a colleague. New stock comes with the stock
 * the admin saw: when something was sold since then, the API refuses it. Undefined when nothing changed.
 */
export function toChanges(
  before: ProductForm,
  now: ProductForm,
  checked: Checked,
): ProductChanges | undefined {
  const inputs = new Set(changedInputs(before, now));
  const has = (part: keyof typeof parts) => parts[part].some((input) => inputs.has(input));
  if (!inputs.size) return undefined;

  const { imageUrl, images, price, discountedPrice, sizes, ...all } = toNewProduct(checked);
  return {
    ...(has("title") && { title: all.title }),
    ...(has("description") && { description: all.description }),
    ...(has("brand") && { brand: all.brand }),
    ...(has("color") && { color: all.color }),
    ...(has("category") && { category: all.category }),
    ...(has("price") && { price, discountedPrice }),
    ...(has("photos") && { imageUrl, images }),
    ...(has("sizes") && { sizes, expectedSizes: toSizes(before.sizes) }),
  };
}
