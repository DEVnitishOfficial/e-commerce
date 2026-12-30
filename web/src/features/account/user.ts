import { useQuery } from "@tanstack/react-query";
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

/** The logged-in customer. "data" is undefined while we do not know yet, and null for a visitor. */
export const useUser = () =>
  useQuery({ queryKey: userKey, queryFn: loadUser, staleTime: 5 * 60 * 1000 });
