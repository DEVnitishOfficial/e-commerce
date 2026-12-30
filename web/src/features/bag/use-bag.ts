import {
  useMutation,
  useMutationState,
  useQuery,
  useQueryClient,
  type QueryClient,
} from "@tanstack/react-query";
import { useMemo } from "react";
import { useUser, userKey, type User } from "@/features/account/user";
import { sessionApi } from "@/lib/api/session";
import { applyChanges, type Bag, type BagChange } from "./bag";

// Each customer has their own entry, so nobody can see the bag of the last one.
const bagKey = (userId?: string) => ["bag", userId];
const changeKey = ["change-bag"];
// Changes are sent one after another, in the order they were made.
const scope = { id: "bag" };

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
    isError: user.isError || (bag.isError && !data),
    isFetching: user.isFetching || bag.isFetching,
    refetch: () => void (user.data ? bag.refetch() : user.refetch()),
  };
}

const currentKey = (queries: QueryClient) => bagKey(queries.getQueryData<User>(userKey)?._id);

// Every answer is the whole bag. A bag that was asked for earlier must not replace it.
const saveBag = (queries: QueryClient, bag: Bag) => {
  const queryKey = currentKey(queries);
  void queries.cancelQueries({ queryKey });
  queries.setQueryData(queryKey, bag);
};
// The API said no, so what we show may be out of date.
const reloadBag = (queries: QueryClient) =>
  void queries.invalidateQueries({ queryKey: currentKey(queries) });

export function useAddItem() {
  const queries = useQueryClient();
  return useMutation({
    scope,
    mutationFn: (item: { productId: string; size: string; quantity?: number }) =>
      sessionApi<Bag>("/api/cart/add", { method: "PUT", body: item }),
    onSuccess: (bag) => saveBag(queries, bag),
    onError: () => reloadBag(queries),
  });
}

/** Changes a quantity or removes an item. useBag shows it at once, and takes it back when it fails. */
export function useChangeItem() {
  const queries = useQueryClient();
  return useMutation({
    scope,
    mutationKey: changeKey,
    mutationFn: ({ itemId, quantity }: BagChange) =>
      quantity > 0
        ? sessionApi<Bag>(`/api/cart_items/${itemId}`, { method: "PATCH", body: { quantity } })
        : sessionApi<Bag>(`/api/cart_items/${itemId}`, { method: "DELETE" }),
    onSuccess: (bag) => saveBag(queries, bag),
    onError: () => reloadBag(queries),
  });
}
