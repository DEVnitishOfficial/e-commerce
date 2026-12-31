import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useSyncExternalStore } from "react";
import { ApiError } from "@/lib/api/client";
import { mayBeSignedIn, sessionApi } from "@/lib/api/session";

export type User = {
  _id: string;
  firstName: string;
  lastName: string;
  email: string;
  mobileNo?: string;
  role: "USER" | "ADMIN";
  createdAt: string;
};

export const userKey = ["user"];

const loadUser = async () => {
  if (!mayBeSignedIn()) return null;
  try {
    return await sessionApi<User>("/user/profile");
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) return null;
    throw error;
  }
};

// React takes over the server's page in parts, and this can be known before the last part. Until then,
// each part must draw what the server drew, which never knows who is logged in.
const nothingToWatch = () => () => {};
const useIsHydrated = () =>
  useSyncExternalStore(
    nothingToWatch,
    () => true,
    () => false,
  );

// React Query does not draw again when only this changes, for example while the profile is already loading.
function useIsInvalidated() {
  const queries = useQueryClient();
  return useSyncExternalStore(
    useCallback((onChange) => queries.getQueryCache().subscribe(onChange), [queries]),
    () => queries.getQueryState(userKey)?.isInvalidated === true,
    () => false,
  );
}

/** The logged-in customer. "data" is undefined while we do not know yet, and null for a visitor. */
export function useUser() {
  const isHydrated = useIsHydrated();
  const query = useQuery({ queryKey: userKey, queryFn: loadUser, staleTime: 5 * 60 * 1000 });
  const isInvalidated = useIsInvalidated();
  return {
    data: isHydrated ? query.data : undefined,
    isError: isHydrated && query.isError,
    isFetching: query.isFetching,
    /** Another tab changed the login, and we do not know yet whether this is still the same person. */
    isUnsure: isHydrated && isInvalidated,
    refetch: query.refetch,
  };
}
