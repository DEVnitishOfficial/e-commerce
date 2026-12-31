"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Message } from "@/components/ui/message";
import { Skeleton } from "@/components/ui/skeleton";
import { useRequireLogin } from "@/features/account/use-require-login";
import { routes } from "@/lib/routes";

/**
 * Shows the admin pages to admins only. This is for convenience: the API checks the role on every request,
 * so nobody gets data or changes anything by getting around it.
 */
export function AdminFrame({ children }: { children: ReactNode }) {
  const { data: user, isError, isFetching, refetch } = useRequireLogin();

  if (user?.role === "ADMIN") return children;
  if (user) {
    return (
      <Message
        heading="h1"
        className="bg-white"
        title="This page is for the shop's staff"
        action={
          <Button asChild>
            <Link href={routes.home}>Go to the shop</Link>
          </Button>
        }
      >
        You are logged in as {user.email}. To manage the shop, log in with a staff account.
      </Message>
    );
  }
  if (isError) {
    return (
      <Message
        heading="h1"
        className="bg-white"
        title="We could not check your login"
        action={
          <Button loading={isFetching} onClick={() => void refetch()}>
            Try again
          </Button>
        }
      >
        Check your connection. You are still logged in.
      </Message>
    );
  }
  return <AdminSkeleton />;
}

export const AdminSkeleton = () => (
  <div role="status" className="space-y-4 panel">
    <span className="sr-only">Loading</span>
    <Skeleton className="h-8 w-44" />
    <Skeleton className="h-11 w-full max-w-xl" />
    <Skeleton className="h-20" />
    <Skeleton className="h-20" />
    <Skeleton className="h-20" />
  </div>
);
