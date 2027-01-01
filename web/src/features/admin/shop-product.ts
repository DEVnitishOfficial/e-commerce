import type { ProductCounts, ProductSize, ShopProduct } from "@/lib/api/types";

export const productGroups = {
  all: { label: "All", group: undefined },
  sale: { label: "On sale", group: "ON_SALE" },
  low: { label: "Low stock", group: "LOW_STOCK" },
  soldout: { label: "Sold out", group: "SOLD_OUT" },
  hidden: { label: "Hidden", group: "HIDDEN" },
} as const satisfies Record<string, { label: string; group: keyof ProductCounts | undefined }>;

export type ProductGroup = keyof typeof productGroups;

export const isProductGroup = (value: string | null): value is ProductGroup =>
  value !== null && Object.hasOwn(productGroups, value);

/** Keep in step with LOW_STOCK in the API's product service, which counts these products. */
const RESTOCK_AT = 2;

/** Sizes that are nearly or completely sold out. */
export const lowSizes = (sizes: ProductSize[]) =>
  sizes.filter(({ quantity }) => quantity <= RESTOCK_AT);

/** The most important thing about a product. Marigold means that the shop has to do something. */
export const productBadge = ({ hiddenAt, quantity, sizes }: ShopProduct) => {
  if (hiddenAt) return { label: "Hidden", tone: "neutral" } as const;
  if (!quantity) return { label: "Sold out", tone: "danger" } as const;
  if (lowSizes(sizes).length) return { label: "Low stock", tone: "warning" } as const;
  return { label: "On sale", tone: "success" } as const;
};
