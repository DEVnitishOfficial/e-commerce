import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useUser } from "@/features/account/user";
import { accessToken, sessionApi } from "@/lib/api/session";
import type { ShopCoupon } from "@/lib/api/types";
import { refreshOffers } from "./actions";
import type { CheckedCoupon } from "./coupon-form";
import { useShopList } from "./use-shop-list";

const shopCoupons = "shop-coupons";
const path = "/api/admin/coupons";
const couponKey = (userId: string | undefined, id: string) => [shopCoupons, userId, "one", id];

export const useShopCoupons = (page: number) =>
  useShopList<ShopCoupon>(shopCoupons, path, { choice: {}, page });

export function useShopCoupon(id: string) {
  const userId = useUser().data?._id;
  return useQuery({
    queryKey: couponKey(userId, id),
    queryFn: () => sessionApi<ShopCoupon>(`${path}/${encodeURIComponent(id)}`),
    enabled: userId !== undefined,
  });
}

/** Shows the change in the shop at once. When only this fails, the shop follows after a minute. */
const showInShop = async () => {
  await refreshOffers((await accessToken()) ?? "").catch(() => null);
};

/** Without an id, it is a new one. */
export function useSaveCoupon(id?: string) {
  const queries = useQueryClient();
  const userId = useUser().data?._id;
  return useMutation({
    mutationFn: async ({ code, ...terms }: CheckedCoupon) => {
      const coupon = id
        ? await sessionApi<ShopCoupon>(`${path}/${id}`, { method: "PUT", body: terms })
        : await sessionApi<ShopCoupon>(path, { method: "POST", body: { code, ...terms } });
      await showInShop();
      return coupon;
    },
    onSuccess: (coupon) => {
      queries.setQueryData(couponKey(userId, coupon._id), coupon);
      void queries.invalidateQueries({ queryKey: [shopCoupons, userId, "list"] });
    },
  });
}

export function useDeleteCoupon() {
  const queries = useQueryClient();
  const userId = useUser().data?._id;
  return useMutation({
    mutationFn: async (id: string) => {
      await sessionApi(`${path}/${id}`, { method: "DELETE" });
      await showInShop();
    },
    onSuccess: () => queries.invalidateQueries({ queryKey: [shopCoupons, userId, "list"] }),
  });
}
