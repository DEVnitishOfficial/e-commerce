import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useUser } from "@/features/account/user";
import { reloadOrders } from "@/features/orders/use-order";
import { sessionApi } from "@/lib/api/session";
import type { ReturnCounts, ShopReturn } from "@/lib/api/types";
import type { Shipment } from "./shipment-schema";
import { readReturnSearch, returnGroups, type ReturnGroup } from "./shop-return";
import { useShopList } from "./use-shop-list";

const shopReturns = "shop-returns";
const path = "/api/admin/returns";
const returnKey = (userId: string | undefined, id: string) => [shopReturns, userId, "one", id];

/** All returns, the newest first. A search looks through every group. */
export function useShopReturns(choice: { group: ReturnGroup; search: string; page: number }) {
  const { group, search, page } = choice;
  const found = readReturnSearch(search);
  return useShopList<ShopReturn>(shopReturns, path, {
    choice: { status: returnGroups[group].status, ...found },
    page,
    enabled: !search || found !== undefined,
  });
}

export function useReturnCounts() {
  const userId = useUser().data?._id;
  return useQuery({
    queryKey: [shopReturns, userId, "counts"],
    queryFn: () => sessionApi<ReturnCounts>(`${path}/counts`),
    enabled: userId !== undefined,
  });
}

export function useShopReturn(id: string) {
  const userId = useUser().data?._id;
  return useQuery({
    queryKey: returnKey(userId, id),
    queryFn: () => sessionApi<ShopReturn>(`${path}/${encodeURIComponent(id)}`),
    enabled: userId !== undefined,
    // An online refund finishes by itself while the page is open.
    refetchInterval: ({ state }) =>
      state.data?.status === "RECEIVED" && !state.data.nextStep ? 10_000 : false,
  });
}

/** What the shop can do with a return, named like the API's routes. */
export type ReturnAction =
  | { name: "approve"; body: { courier: string; pickupOn: string } }
  | { name: "reject"; body: { reason: string } }
  | { name: "receive"; body: { restock: boolean } }
  | { name: "refund"; body: { reference: string } }
  | { name: "ship"; body: Shipment }
  | { name: "deliver" };

export function useReturnAction(id: string) {
  const queries = useQueryClient();
  const userId = useUser().data?._id;
  return useMutation({
    mutationFn: ({ name, ...rest }: ReturnAction) =>
      sessionApi<ShopReturn>(`${path}/${id}/${name}`, { method: "PUT", ...rest }),
    onSuccess: (found) => queries.setQueryData(returnKey(userId, id), found),
    // Also after an error: the customer or a colleague may have changed it in the meantime.
    onSettled: () => {
      void queries.invalidateQueries({ queryKey: [shopReturns] });
      // Admins also shop, and this can be their own order.
      void reloadOrders(queries);
    },
  });
}
