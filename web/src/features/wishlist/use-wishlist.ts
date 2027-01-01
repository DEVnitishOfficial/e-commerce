import { useMutation, useMutationState, useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useMemo } from "react";
import { useUser, userKey } from "@/features/account/user";
import { currentLogin, sessionApi } from "@/lib/api/session";
import type { Page, User, WishlistItem } from "@/lib/api/types";
import { applyChanges, type WishlistChange } from "./wishlist";

const PATH = "/api/wishlist";
// Each customer has their own entry, so nobody can see the wishlist of the last one.
const idsKey = (userId?: string) => ["wishlist-ids", userId];
const changeKey = ["change-wishlist"];
const nothing: string[] = [];
type QueuedChange = WishlistChange & { forLogin: number };

function useIds() {
  const userId = useUser().data?._id;
  return useQuery({
    queryKey: idsKey(userId),
    queryFn: () => sessionApi<string[]>(`${PATH}/ids`),
    enabled: userId !== undefined,
    staleTime: 60_000,
  });
}

/** The ids of all saved products, including changes that are still on their way. */
export function useSavedIds() {
  const userId = useUser().data?._id;
  const { data } = useIds();
  const changes = useMutationState({
    filters: { mutationKey: changeKey, status: "pending" },
    select: ({ state }) => state.variables as QueuedChange,
  });
  const login = currentLogin();
  const saved = useMemo(() => {
    if (!userId) return new Set<string>();
    // A change of the last customer may still be on its way. It is not for this one.
    return applyChanges(
      data ?? nothing,
      changes.filter(({ forLogin }) => forLogin === login),
    );
  }, [userId, data, changes, login]);
  /** False while nobody knows yet whether a product is saved. */
  return { saved, isKnown: data !== undefined };
}

/** Saves or removes a product. useSavedIds shows it at once, and takes it back when it fails. */
export function useChangeWishlist() {
  const queries = useQueryClient();
  const { mutateAsync } = useMutation({
    // One after another, in the order they were made.
    scope: { id: "wishlist" },
    mutationKey: changeKey,
    mutationFn: ({ productId, isSaved, forLogin }: QueuedChange) =>
      sessionApi<string[]>(`${PATH}/${productId}`, {
        method: isSaved ? "PUT" : "DELETE",
        forLogin,
      }),
    onSuccess: (ids) => {
      const queryKey = idsKey(queries.getQueryData<User>(userKey)?._id);
      // An answer that was asked for earlier must not replace this one.
      void queries.cancelQueries({ queryKey });
      queries.setQueryData(queryKey, ids);
    },
    onError: () => void queries.invalidateQueries({ queryKey: ["wishlist-ids"] }),
  });
  return useCallback(
    (change: WishlistChange) => mutateAsync({ ...change, forLogin: currentLogin() }),
    [mutateAsync],
  );
}

/** One page of the wishlist. It is loaded again on every visit, but not while the customer changes it. */
export function useWishlistPage(page: number) {
  const userId = useUser().data?._id;
  const ids = useIds();
  const list = useQuery({
    queryKey: ["wishlist", userId, page],
    queryFn: () =>
      sessionApi<Page<WishlistItem>>(PATH, { query: { pageNumber: page, pageSize: 24 } }),
    enabled: userId !== undefined,
    // A product whose heart was switched off stays until the next visit, so it can be switched on again.
    refetchOnWindowFocus: false,
    // The old page stays, dimmed, until the next one is here. Another customer's page never does.
    placeholderData: (previous, query) => (query?.queryKey[1] === userId ? previous : undefined),
  });
  return {
    // Without the ids every heart here would look switched off, although everything here is saved.
    data: ids.data && list.data,
    isPlaceholderData: list.isPlaceholderData,
    isError: ids.isError || list.isError,
    isFetching: ids.isFetching || list.isFetching,
    refetch: () => {
      if (!ids.data) void ids.refetch();
      if (!list.data) void list.refetch();
    },
  };
}
