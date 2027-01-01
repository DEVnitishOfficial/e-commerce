import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useUser } from "@/features/account/user";
import { orderKey, reloadOrders } from "@/features/orders/use-order";
import { sessionApi } from "@/lib/api/session";
import type { Return, ReturnOptions, ReturnPreview } from "@/lib/api/types";
import type { NewReturn } from "./return-schema";

const path = (orderId: string) => `/api/orders/${encodeURIComponent(orderId)}/returns`;
/** Below the order's key, so everything that reloads the order also reloads its returns. */
const returnsKey = (userId: string | undefined, orderId: string) => [
  ...orderKey(userId, orderId),
  "returns",
];

/** The returns of one order, the newest first. */
export function useReturns(orderId: string) {
  const userId = useUser().data?._id;
  return useQuery({
    queryKey: returnsKey(userId, orderId),
    queryFn: () => sessionApi<Return[]>(path(orderId)),
    enabled: userId !== undefined,
  });
}

export function useReturnOptions(orderId: string) {
  const userId = useUser().data?._id;
  return useQuery({
    queryKey: [...returnsKey(userId, orderId), "options"],
    queryFn: () => sessionApi<ReturnOptions>(`${path(orderId)}/options`),
    enabled: userId !== undefined,
  });
}

/** What comes back for these pieces. The API decides it, because a coupon made every piece cheaper. */
export function useRefundAmount(orderId: string, items: { itemId: string; quantity: number }[]) {
  const userId = useUser().data?._id;
  return useQuery({
    queryKey: [...returnsKey(userId, orderId), "preview", items],
    queryFn: () =>
      sessionApi<ReturnPreview>(`${path(orderId)}/preview`, { method: "POST", body: { items } }),
    enabled: userId !== undefined && items.length > 0,
  });
}

export function useAddReturn(orderId: string) {
  const queries = useQueryClient();
  return useMutation({
    mutationFn: (body: NewReturn & { requestKey: string }) =>
      sessionApi<Return>(path(orderId), { method: "POST", body }),
    onSuccess: () => void reloadOrders(queries),
  });
}

export function useCancelReturn() {
  const queries = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => sessionApi<Return>(`/api/returns/${id}/cancel`, { method: "PUT" }),
    // Also after an error: the shop may have moved on in the meantime.
    onSettled: () => reloadOrders(queries),
  });
}
