"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { DialogsHidden } from "@/components/ui/confirm-dialog";
import { Message } from "@/components/ui/message";
import { Skeleton } from "@/components/ui/skeleton";
import { useRequireLogin } from "@/features/account/use-require-login";
import { routes } from "@/lib/routes";
import { AdminNav } from "./admin-nav";

/**
 * Shows the admin pages to admins only. This is for convenience: the API checks the role on every request,
 * so nobody gets data or changes anything by getting around it.
 *
 * When another tab changes the login, the page is hidden until we know who it is. If it is the same admin,
 * it comes back as it was, with everything they typed.
 */
export function AdminFrame({ children }: { children: ReactNode }) {
  const { data: user, isError, isFetching, isUnsure, refetch } = useRequireLogin();

  if (user?.role === "ADMIN") {
    return (
      <>
        {isUnsure &&
          (isError ? <CheckFailed busy={isFetching} retry={refetch} /> : <AdminSkeleton />)}
        <div hidden={isUnsure}>
          <AdminNav />
          {/* A dialog is drawn outside of this page, so hiding the page does not hide it. */}
          <DialogsHidden value={isUnsure}>{children}</DialogsHidden>
        </div>
      </>
    );
  }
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
  if (isError) return <CheckFailed busy={isFetching} retry={refetch} />;
  return <AdminSkeleton />;
}

const CheckFailed = ({ busy, retry }: { busy: boolean; retry: () => unknown }) => (
  <Message
    heading="h1"
    className="bg-white"
    title="We could not check your login"
    action={
      <Button loading={busy} onClick={() => void retry()}>
        Try again
      </Button>
    }
  >
    Check your connection. You are still logged in.
  </Message>
);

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
