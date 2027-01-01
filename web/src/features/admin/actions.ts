"use server";

import { updateTag } from "next/cache";
import { api } from "@/lib/api/client";
import type { User } from "@/lib/api/types";
import { catalogTag, offersTag, productTag } from "@/lib/product-tag";

const checkAdmin = async (token: string) => {
  const user = await api<User>("/user/profile", { token: String(token) });
  if (user.role !== "ADMIN") throw new Error("Only for admins");
};

/**
 * Shows a changed product in the shop at once, instead of after a minute. Anyone can call a server action,
 * and loading the whole shop again is work, so the API is asked whether this is an admin.
 */
export async function refreshShop(token: string, productId: string) {
  await checkAdmin(token);
  updateTag(catalogTag);
  updateTag(productTag(String(productId)));
}

/** The same for a changed coupon. */
export async function refreshOffers(token: string) {
  await checkAdmin(token);
  updateTag(offersTag);
}
