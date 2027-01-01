import {
  useIsMutating,
  useMutation,
  useMutationState,
  useQuery,
  useQueryClient,
  type QueryClient,
} from "@tanstack/react-query";
import { useCallback, useEffect, useMemo } from "react";
import { useUser, userKey } from "@/features/account/user";
import { api, ApiError } from "@/lib/api/client";
import { checkSameLogin, currentLogin, mayBeSignedIn, sessionApi } from "@/lib/api/session";
import type { Bag, User } from "@/lib/api/types";
import { randomKey } from "@/lib/random-key";
import { applyChanges, type BagChange } from "./bag";
import {
  addToList,
  changeVisitorItems,
  emptyBag,
  onOtherTabChange,
  problemWith,
  problemWithLength,
  setInList,
  useVisitorItems,
  visitorItemId,
  visitorItems,
  withoutSent,
  type ListChange,
  type VisitorItem,
} from "./visitor-bag";

// Each customer has their own entry, so nobody can see the bag of the last one.
const bagKey = (user: User | null | undefined) => ["bag", user === null ? "visitor" : user?._id];
const changeKey = ["change-bag"];
const joinKey = ["join-bag"];
// Changes are sent one after another, in the order they were made.
export const bagScope = { id: "bag" };

/** What was chosen before logging in still has to join the customer's own bag. */
function useJoinState() {
  const isCustomer = Boolean(useUser().data);
  const isWaiting = useVisitorItems().length > 0 && isCustomer;
  const results = useMutationState({
    filters: { mutationKey: joinKey },
    select: ({ state }) => state.status,
  });
  const hasFailed = isWaiting && results.at(-1) === "error";
  return { isJoining: isWaiting && !hasFailed, hasFailed };
}

/** True while anything about the bag is being saved, or waits for it. */
export function useIsBagBusy() {
  const { isJoining } = useJoinState();
  const changing = useIsMutating({
    predicate: ({ options }) => options.scope?.id === bagScope.id,
  });
  return isJoining || changing > 0;
}

async function priceVisitorBag(items: VisitorItem[]): Promise<Bag> {
  if (!items.length) return emptyBag;
  const bag = await api<Bag>("/api/cart/preview", { method: "POST", body: { items } });
  // The answer has the same order. Its own ids are new each time, and a row must stay the same row.
  return {
    ...bag,
    items: bag.items.map((item, index) => {
      const chosen = items[index];
      return chosen ? { ...item, _id: visitorItemId(chosen) } : item;
    }),
  };
}

/** The bag, including changes that are still being saved. Visitors have one too. */
export function useBag() {
  const user = useUser();
  const { isJoining } = useJoinState();
  const isKnown = user.data !== undefined;
  const bag = useQuery({
    queryKey: bagKey(user.data),
    queryFn: () => (user.data ? sessionApi<Bag>("/api/cart") : priceVisitorBag(visitorItems())),
    // The joined bag is on its way. The one from before would only flash by.
    enabled: isKnown && !isJoining,
  });
  const changes = useMutationState({
    filters: { mutationKey: changeKey, status: "pending" },
    select: ({ state }) => state.variables as BagChange,
  });
  const data = useMemo(
    () => (isKnown && !isJoining && bag.data ? applyChanges(bag.data, changes) : undefined),
    [isKnown, isJoining, bag.data, changes],
  );
  return {
    data,
    isVisitor: user.data === null,
    // A failed update does not matter while we still have what was loaded before.
    isError: !data && !isJoining && ((user.isError && !user.data) || bag.isError),
    isFetching: user.isFetching || bag.isFetching,
    refetch: () => void (isKnown ? bag.refetch() : user.refetch()),
  };
}

const currentKey = (queries: QueryClient) => bagKey(queries.getQueryData<User | null>(userKey));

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

const saveAnswer = (queries: QueryClient, bag: Bag, { forLogin }: Queued<object>) => {
  // Someone logged in or out while a visitor's bag was being priced, so it is not the one to show.
  if (forLogin === currentLogin()) saveBag(queries, bag);
  else reloadBag(queries);
};

/** Keeps a change only when the API says that the changed item can be bought like this. */
async function changeVisitorBag(change: ListChange, id: string, isAdding = false): Promise<Bag> {
  const before = visitorItems();
  const wanted = change(before);
  const tooLong = problemWithLength(wanted);
  if (tooLong) throw new ApiError(409, tooLong);
  const bag = await priceVisitorBag(wanted);
  // Another tab changed the list while we asked. The limits and the prices must fit the new one.
  if (visitorItems() !== before) return changeVisitorBag(change, id, isAdding);

  const changed = bag.items.find(({ _id }) => _id === id);
  const inBag = before.find((item) => visitorItemId(item) === id)?.quantity;
  const problem = changed && problemWith(changed, isAdding ? inBag : undefined);
  if (problem) throw new ApiError(409, problem);
  const isKnown = changed?.product.title !== undefined;
  const seenPrice = isKnown ? changed.product.discountedPrice : undefined;
  changeVisitorItems(() =>
    wanted.map((item) =>
      visitorItemId(item) === id ? { ...item, seenPrice, key: randomKey() } : item,
    ),
  );
  return bag;
}

const addAsVisitor = ({ productId, size, quantity = 1 }: NewItem) =>
  changeVisitorBag(
    addToList({ productId, size, quantity }),
    visitorItemId({ productId, size }),
    true,
  );

export function useAddItem() {
  const queries = useQueryClient();
  const { mutateAsync } = useMutation({
    scope: bagScope,
    mutationFn: async ({ forLogin, ...body }: Queued<NewItem>) => {
      // After logging out, nothing the customer was still adding may end up in the visitor's bag.
      checkSameLogin(forLogin);
      if (!mayBeSignedIn()) return addAsVisitor(body);
      try {
        return await sessionApi<Bag>("/api/cart/add", { method: "PUT", body, forLogin });
      } catch (error) {
        const hasEnded = error instanceof ApiError && error.status === 401 && !mayBeSignedIn();
        if (!hasEnded) throw error;
        // The login was too old. The item must not get lost, and joins the bag after the next login.
        return addAsVisitor(body);
      }
    },
    onSuccess: (bag, sent) => saveAnswer(queries, bag, sent),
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
    mutationFn: async ({ itemId, quantity, forLogin }: Queued<BagChange>) => {
      checkSameLogin(forLogin);
      if (!mayBeSignedIn()) return changeVisitorBag(setInList(itemId, quantity), itemId);
      return quantity > 0
        ? sessionApi<Bag>(`/api/cart_items/${itemId}`, {
            method: "PATCH",
            body: { quantity },
            forLogin,
          })
        : sessionApi<Bag>(`/api/cart_items/${itemId}`, { method: "DELETE", forLogin });
    },
    onSuccess: (bag, sent) => saveAnswer(queries, bag, sent),
    onError: () => reloadBag(queries),
  });
  return useCallback(
    (change: BagChange) => mutateAsync({ ...change, forLogin: currentLogin() }),
    [mutateAsync],
  );
}

function useJoin() {
  const queries = useQueryClient();
  const { mutate } = useMutation({
    scope: bagScope,
    mutationKey: joinKey,
    // Safe to send again: the API never adds the same item twice.
    retry: (count, error) =>
      count < 2 && error instanceof ApiError && (error.status === 0 || error.status >= 500),
    mutationFn: async ({ forLogin }: Queued<object>) => {
      const items = visitorItems();
      const bag = await sessionApi<Bag>("/api/cart/join", {
        method: "POST",
        body: { items },
        forLogin,
      });
      return { bag, items };
    },
    onSuccess: ({ bag, items }) => {
      saveBag(queries, bag);
      // Only now. Until the bag has arrived, this browser has the only copy.
      changeVisitorItems(withoutSent(items));
      // A checkout that was opened before this does not have these items yet.
      void queries.invalidateQueries({ queryKey: ["checkout"] });
    },
  });
  return useCallback(() => mutate({ forLogin: currentLogin() }), [mutate]);
}

/** Joins the visitor's bag with the customer's own as soon as someone logs in. Needed once in the shop. */
export function useJoinAfterLogin() {
  const queries = useQueryClient();
  const user = useUser();
  const userId = user.data?._id;
  const items = useVisitorItems();
  const join = useJoin();

  useEffect(() => {
    if (userId !== undefined && !user.isUnsure && items.length) join();
  }, [userId, user.isUnsure, items, join]);

  useEffect(
    () => onOtherTabChange(() => void queries.invalidateQueries({ queryKey: bagKey(null) })),
    [queries],
  );
}

/** When joining did not work, the customer decides: once more, or without those items. */
export function useFailedJoin() {
  const { hasFailed } = useJoinState();
  const tryAgain = useJoin();
  const leaveOut = () => changeVisitorItems(() => []);
  return { hasFailed, tryAgain, leaveOut };
}
