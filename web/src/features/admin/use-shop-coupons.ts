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

/** Shows the change in the shop at once. It is saved, so when only this fails, the shop follows by itself. */
const showInShop = () =>
  accessToken()
    .then((token) => refreshOffers(token ?? ""))
    .catch(() => null);

export function useSaveCoupon() {
  const queries = useQueryClient();
  const userId = useUser().data?._id;
  return useMutation({
    /** "before" is the coupon as the form knew it. Without it, this is a new one. */
    mutationFn: async ({ checked, before }: { checked: CheckedCoupon; before?: ShopCoupon }) => {
      const { code, ...terms } = checked;
      const coupon = before
        ? await sessionApi<ShopCoupon>(`${path}/${before._id}`, {
            method: "PUT",
            body: { ...terms, revision: before.revision },
          })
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
