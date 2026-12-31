import { useQuery } from "@tanstack/react-query";
import { useUser } from "@/features/account/user";
import { sessionApi } from "@/lib/api/session";

type Page<Item> = { content: Item[]; totalPages: number; totalItems: number };
type Choice = Record<string, string | undefined>;

/**
 * One page of a list for the shop. While the next page or group loads, the old one stays. "isOtherList"
 * then says that its number of pages belongs to something else.
 */
export function useShopList<Item>(
  name: string,
  path: string,
  { choice, page, enabled = true }: { choice: Choice; page: number; enabled?: boolean },
) {
  const userId = useUser().data?._id;
  const list = JSON.stringify(choice);
  const query = useQuery({
    queryKey: [name, userId, "list", list, page],
    queryFn: async () => ({
      ...(await sessionApi<Page<Item>>(path, {
        query: { ...choice, pageNumber: page, pageSize: 20 },
      })),
      list,
    }),
    enabled: userId !== undefined && enabled,
    placeholderData: (previous, last) => (last?.queryKey[1] === userId ? previous : undefined),
  });
  return { ...query, isOtherList: query.data?.list !== list };
}
