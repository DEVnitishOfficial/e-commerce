import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useUser } from "@/features/account/user";
import { sessionApi } from "@/lib/api/session";
import type { Address, AddressDetails } from "@/lib/api/types";
import { withSaved } from "./address-list";

const PATH = "/api/addresses";

const useAddressesKey = () => ["addresses", useUser().data?._id];

/** The customer's addresses, with the default first. */
export function useAddresses() {
  const queryKey = useAddressesKey();
  return useQuery({
    queryKey,
    queryFn: () => sessionApi<Address[]>(PATH),
    enabled: queryKey[1] !== undefined,
  });
}

type Saved = Partial<AddressDetails> & { isDefault?: true };

/** Adds an address, or changes one when there is an id. */
export function useSaveAddress() {
  const queries = useQueryClient();
  const queryKey = useAddressesKey();
  return useMutation({
    mutationFn: ({ id, ...body }: Saved & { id?: string }) =>
      id
        ? sessionApi<Address>(`${PATH}/${id}`, { method: "PATCH", body })
        : sessionApi<Address>(PATH, { method: "POST", body }),
    // The list must contain the address even when loading the list again fails.
    onSuccess: (saved) =>
      queries.setQueryData<Address[]>(queryKey, (list) => list && withSaved(list, saved)),
    // Saving is finished when the list is up to date.
    onSettled: () => queries.invalidateQueries({ queryKey }),
  });
}

export function useDeleteAddress() {
  const queries = useQueryClient();
  const queryKey = useAddressesKey();
  return useMutation({
    mutationFn: (id: string) => sessionApi<null>(`${PATH}/${id}`, { method: "DELETE" }),
    onSettled: () => queries.invalidateQueries({ queryKey }),
  });
}
