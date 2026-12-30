import { cacheLife } from "next/cache";
import { api } from "@/lib/api/client";
import type { ProductPage } from "./types";

export type ProductFilters = {
  category?: string;
  sort?: "newest" | "price_low" | "price_high" | "discount";
  minDiscount?: number;
  minPrice?: number;
  maxPrice?: number;
  stock?: "in_stock" | "out_of_stock";
  pageNumber?: number;
  pageSize?: number;
};

/** Shared by all visitors and renewed about once a minute. */
export async function getProducts(filters: ProductFilters): Promise<ProductPage> {
  "use cache";
  cacheLife("minutes");
  return api<ProductPage>("/api/products", { query: filters });
}
