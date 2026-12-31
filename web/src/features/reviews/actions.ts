"use server";

import { updateTag } from "next/cache";
import { productTag } from "@/lib/product-tag";

/**
 * Loads the product again after its rating changed, so the customer sees their own stars at once.
 * Anyone can call this. It changes nothing and only costs one new request to the API.
 */
export async function refreshProduct(id: string) {
  if (/^[0-9a-f]{24}$/.test(String(id))) updateTag(productTag(id));
}
