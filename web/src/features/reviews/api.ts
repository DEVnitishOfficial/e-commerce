import { cacheLife, cacheTag } from "next/cache";
import { api } from "@/lib/api/client";
import { productTag } from "@/lib/product-tag";
import { REVIEWS_PER_PAGE, type RatingSummary, type ReviewPage } from "./review";

/** The ratings and the newest reviews. Shared by all visitors, and renewed when someone reviews. */
export async function getReviews(
  productId: string,
): Promise<{ summary: RatingSummary; firstPage: ReviewPage }> {
  "use cache";
  cacheLife("minutes");
  cacheTag(productTag(productId));
  const id = encodeURIComponent(productId);
  const [summary, firstPage] = await Promise.all([
    api<RatingSummary>(`/api/ratings/product/${id}`),
    api<ReviewPage>(`/api/reviews/product/${id}`, { query: { pageSize: REVIEWS_PER_PAGE } }),
  ]);
  return { summary, firstPage };
}
