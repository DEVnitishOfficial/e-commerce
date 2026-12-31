import { useQuery } from "@tanstack/react-query";
import { useUser } from "@/features/account/user";
import { sessionApi } from "@/lib/api/session";
import type { Order } from "./order";

export const orderKey = (userId: string | undefined, id: string) => ["orders", userId, id];

export function useOrder(id: string) {
  const userId = useUser().data?._id;
  return useQuery({
    queryKey: orderKey(userId, id),
    queryFn: () => sessionApi<Order>(`/api/orders/${encodeURIComponent(id)}`),
    enabled: userId !== undefined,
  });
}
