import { cacheLife, cacheTag } from "next/cache";
import { api } from "@/lib/api/client";
import type { Page, RatingSummary, Review } from "@/lib/api/types";
import { productTag } from "@/lib/product-tag";
import { REVIEWS_PER_PAGE } from "./review";

/** The ratings and the newest reviews. Shared by all visitors, and renewed when someone reviews. */
export async function getReviews(
  productId: string,
): Promise<{ summary: RatingSummary; firstPage: Page<Review> }> {
  "use cache";
  cacheLife("minutes");
  cacheTag(productTag(productId));
  const id = encodeURIComponent(productId);
  const [summary, firstPage] = await Promise.all([
    api<RatingSummary>(`/api/ratings/product/${id}`),
    api<Page<Review>>(`/api/reviews/product/${id}`, { query: { pageSize: REVIEWS_PER_PAGE } }),
  ]);
  return { summary, firstPage };
}
