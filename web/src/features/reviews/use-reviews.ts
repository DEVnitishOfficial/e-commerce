import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useUser, userKey } from "@/features/account/user";
import { api } from "@/lib/api/client";
import { currentLogin, sessionApi } from "@/lib/api/session";
import type { OwnReview, Page, Review, Stars } from "@/lib/api/types";
import { refreshProduct } from "./actions";
import { REVIEWS_PER_PAGE } from "./review";

const ownKey = (userId: string | undefined, productId: string) => ["own-review", userId, productId];

/** The public reviews, newest first. The server has already loaded the first page. */
export function useReviews(productId: string, stars: Stars | undefined, firstPage: Page<Review>) {
  return useInfiniteQuery({
    queryKey: ["reviews", productId, stars ?? "all"],
    queryFn: ({ pageParam }) =>
      api<Page<Review>>(`/api/reviews/product/${productId}`, {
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

/**
 * Saves only for the login that opened the form. Another tab can log in as someone else, and one
 * customer's text must never appear under the name of another.
 */
export function useSaveReview(productId: string) {
  const queries = useQueryClient();
  const userId = useUser().data?._id;
  const [login, setLogin] = useState(currentLogin);
  return useMutation({
    mutationFn: (body: { rating: number; review: string | null }) =>
      sessionApi<OwnReview>(`/api/reviews/mine/${productId}`, {
        method: "PUT",
        body,
        forLogin: login,
      }),
    onSuccess: (own) => queries.setQueryData(ownKey(userId, productId), own),
    onError: async () => {
      if (login === currentLogin()) return;
      // For another customer this form closes. If the same one logged in again, trying again works.
      await queries.refetchQueries({ queryKey: userKey });
      if (queries.getQueryState(userKey)?.status === "success") setLogin(currentLogin());
    },
  });
}

/** Brings the average and the list up to date after a review was saved. */
export function useRefreshReviews(productId: string) {
  const queries = useQueryClient();
  return useMutation({
    mutationFn: () =>
      Promise.all([
        refreshProduct(productId),
        queries.invalidateQueries({ queryKey: ["reviews", productId] }, { throwOnError: true }),
      ]),
  });
}
