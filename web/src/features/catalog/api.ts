import { cacheLife, cacheTag } from "next/cache";
import { api, ApiError } from "@/lib/api/client";
import { catalogTag, productTag } from "@/lib/product-tag";
import type { ProductQuery } from "@/lib/routes";
import type { Category, FilterValues, Product, ProductPage } from "./types";

// Everything here is shared by all visitors and renewed about once a minute.

const toApiQuery = ({ page, color, size, ...filters }: ProductQuery) => ({
  ...filters,
  color: color?.join(","),
  size: size?.join(","),
  pageNumber: page,
});

export async function getProducts(filters: ProductQuery, pageSize: number): Promise<ProductPage> {
  "use cache";
  cacheLife("minutes");
  cacheTag(catalogTag);
  return api<ProductPage>(filters.query ? "/api/products/search" : "/api/products", {
    query: { ...toApiQuery(filters), pageSize },
  });
}

export async function getFilterValues(filters: ProductQuery): Promise<FilterValues> {
  "use cache";
  cacheLife("minutes");
  cacheTag(catalogTag);
  return api<FilterValues>("/api/products/filters", { query: toApiQuery(filters) });
}

export async function getCategories(): Promise<Category[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag(catalogTag);
  return api<Category[]>("/api/categories");
}

/** Null when there is no such product, or it is no longer sold. */
export async function getProduct(id: string): Promise<Product | null> {
  "use cache";
  cacheLife("minutes");
  cacheTag(productTag(id));
  try {
    return await api<Product>(`/api/products/id/${encodeURIComponent(id)}`);
  } catch (error) {
    // The API answers 400 to something that is not an id at all.
    if (error instanceof ApiError && [400, 404].includes(error.status)) return null;
    throw error;
  }
}
