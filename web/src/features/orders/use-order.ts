import { useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { useUser } from "@/features/account/user";
import { sessionApi } from "@/lib/api/session";
import type { Order } from "./order";
import { orderGroups, type OrderGroup } from "./progress";

export const orderKey = (userId: string | undefined, id: string) => ["orders", userId, id];

export const reloadOrders = (queries: QueryClient) =>
  queries.invalidateQueries({ queryKey: ["orders"] });

export function useOrder(id: string) {
  const userId = useUser().data?._id;
  return useQuery({
    queryKey: orderKey(userId, id),
    queryFn: () => sessionApi<Order>(`/api/orders/${encodeURIComponent(id)}`),
    enabled: userId !== undefined,
  });
}

type OrderPage = {
  content: Order[];
  currentPage: number;
  totalPages: number;
  totalItems: number;
};

/** The customer's orders, newest first. */
export function useOrders(group: OrderGroup, page: number) {
  const userId = useUser().data?._id;
  const status = orderGroups[group].statuses.join(",");
  return useQuery({
    queryKey: ["orders", userId, "list", group, page],
    queryFn: async () => ({
      ...(await sessionApi<OrderPage>("/api/orders/user", {
        query: { status: status || undefined, pageNumber: page, pageSize: 10 },
      })),
      group,
    }),
    enabled: userId !== undefined,
    // The old list stays, dimmed, until the new one is here. Another customer's list never does.
    placeholderData: (previous, query) => (query?.queryKey[1] === userId ? previous : undefined),
  });
}

export function useCancelOrder(id: string) {
  const queries = useQueryClient();
  const userId = useUser().data?._id;
  return useMutation({
    mutationFn: (reason: string | undefined) =>
      sessionApi<Order>(`/api/orders/${id}/cancel`, { method: "PUT", body: { reason } }),
    onSuccess: (order) => queries.setQueryData(orderKey(userId, id), order),
    // Also after an error: the shop may have sent the order in the meantime.
    onSettled: () => reloadOrders(queries),
  });
}
