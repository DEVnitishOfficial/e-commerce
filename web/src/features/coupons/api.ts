import { cacheLife, cacheTag } from "next/cache";
import { api } from "@/lib/api/client";
import type { Offer } from "@/lib/api/types";
import { offersTag } from "@/lib/product-tag";

/** The coupons that everyone may see, the newest first. Shared by all visitors. */
export async function getOffers(): Promise<Offer[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag(offersTag);
  return api<Offer[]>("/api/coupons");
}
