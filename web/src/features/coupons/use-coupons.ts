import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback } from "react";
import { useUser } from "@/features/account/user";
import { bagScope, reloadBag, saveBag, useIsBagBusy } from "@/features/bag/use-bag";
import { currentLogin, sessionApi } from "@/lib/api/session";
import type { Bag, BagOffer, CheckoutPreview } from "@/lib/api/types";

/** What this customer can use, the biggest saving first. It depends on what the bag costs. */
export function useBagOffers(salePrice: number, enabled: boolean) {
  const userId = useUser().data?._id;
  // The API looks at the saved bag, so changes that are still on their way have to arrive first.
  const isBusy = useIsBagBusy();
  return useQuery({
    queryKey: ["offers", userId, salePrice],
    queryFn: () => sessionApi<BagOffer[]>("/api/cart/offers"),
    enabled: userId !== undefined && enabled && !isBusy,
    // The old savings stay until the new ones are here, but never those of another customer.
    placeholderData: (previous, query) => (query?.queryKey[1] === userId ? previous : undefined),
  });
}

/** Puts a coupon in the bag, or takes it out with null. */
export function useChangeCoupon() {
  const queries = useQueryClient();
  const { mutateAsync } = useMutation({
    // After the changes to the bag that are still being saved.
    scope: bagScope,
    mutationFn: ({ code, forLogin }: { code: string | null; forLogin: number }) =>
      code === null
        ? sessionApi<Bag>("/api/cart/coupon", { method: "DELETE", forLogin })
        : sessionApi<Bag>("/api/cart/coupon", { method: "PUT", body: { code }, forLogin }),
    onSuccess: async (bag) => {
      saveBag(queries, bag);
      // An answer that was asked for earlier must not replace this one.
      await queries.cancelQueries({ queryKey: ["checkout"] });
      // The checkout shows the same bag, with the address and the ways to pay beside it.
      queries.setQueriesData<CheckoutPreview>(
        { queryKey: ["checkout"] },
        (preview) =>
          preview && {
            ...preview,
            ...bag,
            canCheckout: bag.canCheckout && preview.shippingAddress !== null,
          },
      );
    },
    // It may have worked, and only the answer was lost.
    onError: async () => {
      reloadBag(queries);
      await queries.cancelQueries({ queryKey: ["checkout"] });
      void queries.invalidateQueries({ queryKey: ["checkout"] });
    },
  });
  return useCallback(
    (code: string | null) => mutateAsync({ code, forLogin: currentLogin() }),
    [mutateAsync],
  );
}
