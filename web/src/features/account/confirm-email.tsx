"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { api, ApiError } from "@/lib/api/client";
import { routes } from "@/lib/routes";
import { useLinkToken } from "@/lib/use-link-token";
import { AuthFormSkeleton } from "./auth-page";
import { userKey } from "./user";

/** Opened from the link in the email. There is nothing to press, and doing it twice changes nothing. */
export function ConfirmEmail() {
  const token = useLinkToken();
  const queries = useQueryClient();
  const { isSuccess, isError, error, isFetching, refetch } = useQuery({
    queryKey: ["confirm-email", token],
    queryFn: async () => {
      await api("/auth/confirm-email", { method: "POST", body: { token } });
      return true;
    },
    enabled: Boolean(token),
    staleTime: Infinity,
  });
  // Shows it on the profile page too.
  useEffect(() => {
    if (isSuccess) void queries.invalidateQueries({ queryKey: userKey });
  }, [isSuccess, queries]);

  if (isSuccess) {
    return (
      <div role="status" className="space-y-4">
        <p className="font-semibold text-leaf">Thank you. Your email address is confirmed.</p>
        <p className="text-ink-soft">We write to you there about every order.</p>
        <Button asChild>
          <Link href={routes.products()}>Start shopping</Link>
        </Button>
      </div>
    );
  }
  if (token === "" || (isError && error instanceof ApiError && error.status === 400)) {
    return (
      <div role="alert" className="space-y-4">
        <p className="font-semibold">This link does not work any more.</p>
        <p className="text-ink-soft">
          A link works for 3 days. Your profile can send you a new one.
        </p>
        <Button asChild>
          <Link href={routes.account}>Go to my profile</Link>
        </Button>
      </div>
    );
  }
  if (isError) {
    return (
      <div role="alert" className="space-y-4">
        <p>We could not reach the shop. Check your connection and try again.</p>
        <Button loading={isFetching} onClick={() => void refetch()}>
          Try again
        </Button>
      </div>
    );
  }
  return <AuthFormSkeleton />;
}
