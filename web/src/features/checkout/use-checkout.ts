import { useIsMutating, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback } from "react";
import { useUser } from "@/features/account/user";
import type { AddressDetails } from "@/features/addresses/address";
import type { Bag } from "@/features/bag/bag";
import { bagScope, reloadBag } from "@/features/bag/use-bag";
import type { Order, PaymentMethod } from "@/features/orders/order";
import { orderKey, reloadOrders } from "@/features/orders/use-order";
import { currentLogin, sessionApi } from "@/lib/api/session";

export type CheckoutPreview = Bag & { paymentMethods: PaymentMethod[] };

/** What will be ordered, with the price from the API. Every visit to the page asks again. */
export function useCheckoutPreview(visit: number) {
  const userId = useUser().data?._id;
  // Changes to the bag that are still being saved must be in the price.
  const isBusy =
    useIsMutating({ predicate: ({ options }) => options.scope?.id === bagScope.id }) > 0;
  return useQuery({
    queryKey: ["checkout", userId, visit],
    queryFn: () =>
      sessionApi<CheckoutPreview>("/api/checkout/preview", { method: "POST", body: {} }),
    enabled: userId !== undefined && !isBusy,
    gcTime: 0,
    // Not by itself after ordering: the bag is empty then, and the page would show that for a moment.
    staleTime: Infinity,
    refetchOnWindowFocus: "always",
  });
}

export type Purchase = {
  addressId: string;
  paymentMethod: PaymentMethod;
  /** The total the customer saw. The API refuses the order when it is different now. */
  expectedTotal: number;
  /** The same for the items and the address, which can change without changing the total. */
  expectedItems: { productId: string; size: string; quantity: number }[];
  expectedAddress: AddressDetails;
  /** The same for every try of one purchase, so trying again can never order twice. */
  requestKey: string;
};

export function usePlaceOrder() {
  const queries = useQueryClient();
  const userId = useUser().data?._id;
  const { mutateAsync } = useMutation({
    scope: bagScope,
    mutationFn: ({ forLogin, ...body }: Purchase & { forLogin: number }) =>
      sessionApi<Order>("/api/orders", { method: "POST", body, forLogin }),
    onSuccess: (order) => {
      queries.setQueryData(orderKey(userId, order._id), order);
      reloadBag(queries);
      void reloadOrders(queries);
    },
    // The price, the stock or the address may have changed.
    onError: () => {
      void queries.invalidateQueries({ queryKey: ["checkout"] });
      void queries.invalidateQueries({ queryKey: ["addresses"] });
      reloadBag(queries);
    },
  });
  return useCallback(
    (purchase: Purchase) => mutateAsync({ ...purchase, forLogin: currentLogin() }),
    [mutateAsync],
  );
}

/** crypto.randomUUID is missing on pages without https, such as a phone that opens the local website. */
export const newRequestKey = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
