import { useQuery } from "@tanstack/react-query";
import { useUser } from "@/features/account/user";
import { sessionApi } from "@/lib/api/session";
import type { Dashboard } from "@/lib/api/types";

/** What was sold in the last days. While another time loads, the old one stays. */
export function useDashboard(days: number) {
  const userId = useUser().data?._id;
  return useQuery({
    queryKey: ["dashboard", userId, days],
    queryFn: () => sessionApi<Dashboard>("/api/admin/dashboard", { query: { days } }),
    enabled: userId !== undefined,
    placeholderData: (previous, last) => (last?.queryKey[1] === userId ? previous : undefined),
  });
}
