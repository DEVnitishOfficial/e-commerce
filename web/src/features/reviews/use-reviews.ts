import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useUser } from "@/features/account/user";
import { api } from "@/lib/api/client";
import { sessionApi } from "@/lib/api/session";
import { refreshProduct } from "./actions";
import { REVIEWS_PER_PAGE, type OwnReview, type ReviewPage, type Stars } from "./review";

const ownKey = (userId: string | undefined, productId: string) => ["own-review", userId, productId];

/** The public reviews, newest first. The server has already loaded the first page. */
export function useReviews(productId: string, stars: Stars | undefined, firstPage: ReviewPage) {
  return useInfiniteQuery({
    queryKey: ["reviews", productId, stars ?? "all"],
    queryFn: ({ pageParam }) =>
      api<ReviewPage>(`/api/reviews/product/${productId}`, {
        query: { rating: stars, pageNumber: pageParam, pageSize: REVIEWS_PER_PAGE },
      }),
    initialPageParam: 1,
    getNextPageParam: ({ currentPage, totalPages }) =>
      currentPage < totalPages ? currentPage + 1 : undefined,
    initialData: stars ? undefined : { pages: [firstPage], pageParams: [1] },
    staleTime: 60 * 1000,
  });
}

/** What the customer wrote, and whether they may write. */
export function useOwnReview(productId: string) {
  const userId = useUser().data?._id;
  return useQuery({
    queryKey: ownKey(userId, productId),
    queryFn: () => sessionApi<OwnReview>(`/api/reviews/mine/${productId}`),
    enabled: userId !== undefined,
  });
}

export function useSaveReview(productId: string) {
  const queries = useQueryClient();
  const userId = useUser().data?._id;
  return useMutation({
    mutationFn: (body: { rating: number; review: string | null }) =>
      sessionApi<OwnReview>(`/api/reviews/mine/${productId}`, { method: "PUT", body }),
    onSuccess: async (own) => {
      queries.setQueryData(ownKey(userId, productId), own);
      await Promise.all([
        queries.invalidateQueries({ queryKey: ["reviews", productId] }),
        // The review is saved. If only this fails, the average is up to date a minute later.
        refreshProduct(productId).catch(() => undefined),
      ]);
    },
  });
}
