import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useUser } from "@/features/account/user";
import { reloadOrders } from "@/features/orders/use-order";
import { sessionApi } from "@/lib/api/session";
import type { OrderCounts, ShopOrder } from "@/lib/api/types";
import type { Shipment } from "./shipment-schema";
import { orderGroups, readSearch, type ShopOrderGroup } from "./shop-order";
import { useShopList } from "./use-shop-list";

const shopOrders = "shop-orders";
const orderKey = (userId: string | undefined, id: string) => [shopOrders, userId, "one", id];

export type ListChoice = { group: ShopOrderGroup; search: string; page: number };

/** All customers' orders, newest first. A search looks through every group. */
export function useShopOrders({ group, search, page }: ListChoice) {
  const found = readSearch(search);
  return useShopList<ShopOrder>(shopOrders, "/api/admin/orders", {
    choice: { status: orderGroups[group].status, ...found },
    page,
    enabled: !search || found !== undefined,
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
