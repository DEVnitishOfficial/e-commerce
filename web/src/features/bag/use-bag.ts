import {
  useIsMutating,
  useMutation,
  useMutationState,
  useQuery,
  useQueryClient,
  type QueryClient,
} from "@tanstack/react-query";
import { useCallback, useMemo } from "react";
import { useUser, userKey } from "@/features/account/user";
import { currentLogin, sessionApi } from "@/lib/api/session";
import type { Bag, User } from "@/lib/api/types";
import { applyChanges, type BagChange } from "./bag";

// Each customer has their own entry, so nobody can see the bag of the last one.
const bagKey = (userId?: string) => ["bag", userId];
const changeKey = ["change-bag"];
// Changes are sent one after another, in the order they were made.
export const bagScope = { id: "bag" };

/** True while anything about the bag is being saved, or waits for it. */
export const useIsBagBusy = () =>
  useIsMutating({ predicate: ({ options }) => options.scope?.id === bagScope.id }) > 0;

/** The bag, including changes that are still being saved. */
export function useBag() {
  const user = useUser();
  const userId = user.data?._id;
  const bag = useQuery({
    queryKey: bagKey(userId),
    queryFn: () => sessionApi<Bag>("/api/cart"),
    enabled: userId !== undefined,
  });
  const changes = useMutationState({
    filters: { mutationKey: changeKey, status: "pending" },
    select: ({ state }) => state.variables as BagChange,
  });
  const data = useMemo(
    () => (userId && bag.data ? applyChanges(bag.data, changes) : undefined),
    [userId, bag.data, changes],
  );
  return {
    data,
    isVisitor: user.data === null,
    // A failed update does not matter while we still have what was loaded before.
    isError: !data && ((user.isError && !user.data) || bag.isError),
    isFetching: user.isFetching || bag.isFetching,
    refetch: () => void (user.data ? bag.refetch() : user.refetch()),
  };
}

const currentKey = (queries: QueryClient) => bagKey(queries.getQueryData<User>(userKey)?._id);

// Every answer is the whole bag. A bag that was asked for earlier must not replace it.
export const saveBag = (queries: QueryClient, bag: Bag) => {
  const queryKey = currentKey(queries);
  void queries.cancelQueries({ queryKey });
  queries.setQueryData(queryKey, bag);
};
/** For when what we show may be out of date, for example because the API said no. */
export const reloadBag = (queries: QueryClient) =>
  void queries.invalidateQueries({ queryKey: currentKey(queries) });

type NewItem = { productId: string; size: string; quantity?: number };
// A change can wait behind another one. It must never be sent for a customer who logged in meanwhile.
type Queued<T> = T & { forLogin: number };

export function useAddItem() {
  const queries = useQueryClient();
  const { mutateAsync } = useMutation({
    scope: bagScope,
    mutationFn: ({ forLogin, ...body }: Queued<NewItem>) =>
      sessionApi<Bag>("/api/cart/add", { method: "PUT", body, forLogin }),
    onSuccess: (bag) => saveBag(queries, bag),
    onError: () => reloadBag(queries),
  });
  return useCallback(
    (item: NewItem) => mutateAsync({ ...item, forLogin: currentLogin() }),
    [mutateAsync],
  );
}

/** Changes a quantity or removes an item. useBag shows it at once, and takes it back when it fails. */
export function useChangeItem() {
  const queries = useQueryClient();
  const { mutateAsync } = useMutation({
    scope: bagScope,
    mutationKey: changeKey,
    mutationFn: ({ itemId, quantity, forLogin }: Queued<BagChange>) =>
      quantity > 0
        ? sessionApi<Bag>(`/api/cart_items/${itemId}`, {
            method: "PATCH",
            body: { quantity },
            forLogin,
          })
        : sessionApi<Bag>(`/api/cart_items/${itemId}`, { method: "DELETE", forLogin }),
    onSuccess: (bag) => saveBag(queries, bag),
    onError: () => reloadBag(queries),
  });
  return useCallback(
    (change: BagChange) => mutateAsync({ ...change, forLogin: currentLogin() }),
    [mutateAsync],
  );
}
