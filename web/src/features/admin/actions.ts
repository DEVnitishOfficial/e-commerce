"use server";

import { updateTag } from "next/cache";
import type { User } from "@/features/account/user";
import { api } from "@/lib/api/client";
import { catalogTag, productTag } from "@/lib/product-tag";

/**
 * Shows a changed product in the shop at once, instead of after a minute. Anyone can call a server action,
 * and loading the whole shop again is work, so the API is asked whether this is an admin.
 */
export async function refreshShop(token: string, productId: string) {
  const user = await api<User>("/user/profile", { token: String(token) });
  if (user.role !== "ADMIN") throw new Error("Only for admins");
  updateTag(catalogTag);
  updateTag(productTag(String(productId)));
}
