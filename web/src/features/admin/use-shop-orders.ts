import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useUser } from "@/features/account/user";
import { reloadOrders } from "@/features/orders/use-order";
import { sessionApi } from "@/lib/api/session";
import type { Shipment } from "./shipment-schema";
import {
  orderGroups,
  readSearch,
  type OrderCounts,
  type ShopOrder,
  type ShopOrderGroup,
} from "./shop-order";

const shopOrders = "shop-orders";
const orderKey = (userId: string | undefined, id: string) => [shopOrders, userId, "one", id];

type OrderPage = { content: ShopOrder[]; totalPages: number; totalItems: number };

export type ListChoice = { group: ShopOrderGroup; search: string; page: number };

/** All customers' orders, newest first. A search looks through every group. */
export function useShopOrders({ group, search, page }: ListChoice) {
  const userId = useUser().data?._id;
  const found = readSearch(search);
  return useQuery({
    queryKey: [shopOrders, userId, "list", group, search, page],
    queryFn: async () => ({
      ...(await sessionApi<OrderPage>("/api/admin/orders", {
        query: { status: orderGroups[group].status, ...found, pageNumber: page, pageSize: 20 },
      })),
      group,
      search,
    }),
    enabled: userId !== undefined && (!search || found !== undefined),
    placeholderData: (previous, query) => (query?.queryKey[1] === userId ? previous : undefined),
  });
}

export function useOrderCounts() {
  const userId = useUser().data?._id;
  return useQuery({
    queryKey: [shopOrders, userId, "counts"],
    queryFn: () => sessionApi<OrderCounts>("/api/admin/orders/counts"),
    enabled: userId !== undefined,
  });
}

export function useShopOrder(id: string) {
  const userId = useUser().data?._id;
  return useQuery({
    queryKey: orderKey(userId, id),
    queryFn: () => sessionApi<ShopOrder>(`/api/admin/orders/${encodeURIComponent(id)}`),
    enabled: userId !== undefined,
  });
}

/** What the shop can do with an order, named like the API's routes. */
export type OrderAction =
  | { name: "confirmed" | "out-for-delivery" | "deliver" }
  | { name: "ship"; body: Shipment }
  | { name: "cancel"; body: { reason: string } };

export function useOrderAction(id: string) {
  const queries = useQueryClient();
  const userId = useUser().data?._id;
  return useMutation({
    mutationFn: ({ name, ...rest }: OrderAction) =>
      sessionApi<ShopOrder>(`/api/admin/orders/${id}/${name}`, { method: "PUT", ...rest }),
    onSuccess: (order) => queries.setQueryData(orderKey(userId, id), order),
    // Also after an error: the customer or a colleague may have changed the order in the meantime.
    onSettled: () => {
      void queries.invalidateQueries({ queryKey: [shopOrders] });
      // Admins also shop, and this can be their own order.
      void reloadOrders(queries);
    },
  });
}
