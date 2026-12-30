"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { startSession } from "@/lib/api/session";
import { useUser, userKey, type User } from "./user";

export type NewSession = { jwt: string; user: User };

/** Remembers a new login. Everything on the page that shows the customer follows by itself. */
export function useStartSession() {
  const queries = useQueryClient();
  return ({ jwt, user }: NewSession) => {
    startSession(jwt);
    queries.setQueryData(userKey, user);
  };
}

/** Moves on as soon as someone is logged in, also when they already were. */
export function useLeaveWhenSignedIn(next: string) {
  const router = useRouter();
  const { data: user } = useUser();
  useEffect(() => {
    if (user) router.replace(next);
  }, [user, next, router]);
}
