"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { createContext, use, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Message } from "@/components/ui/message";
import { Skeleton } from "@/components/ui/skeleton";
import type { User } from "@/lib/api/types";
import { cn } from "@/lib/cn";
import { routes } from "@/lib/routes";
import { useLogout } from "./use-logout";
import { useRequireLogin } from "./use-require-login";

const UserContext = createContext<User | null>(null);

/** The customer on a page inside AccountFrame, where someone is always logged in. */
export function useCustomer() {
  const user = use(UserContext);
  if (!user) throw new Error("useCustomer needs an AccountFrame around it");
  return user;
}

/** One order also belongs to "My orders". Every address starts with that of the profile. */
const isInside = (pathname: string, href: string) =>
  pathname === href || (href !== routes.account && pathname.startsWith(`${href}/`));

const pages = [
  { label: "My profile", href: routes.account },
  { label: "My orders", href: routes.orders() },
  { label: "My addresses", href: routes.addresses },
  { label: "Password", href: routes.password },
];
const adminPage = { label: "Shop admin", href: routes.adminOrders() };

/**
 * The frame of every account page. Visitors go to the login page first and then come back.
 */
export function AccountFrame({ children }: { children: ReactNode }) {
  const { data: user, isError, isFetching, refetch } = useRequireLogin();
  const pathname = usePathname();

  if (isError && !user) {
    return (
      <Message
        heading="h1"
        className="bg-white"
        title="We could not load your account"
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
  if (!user) return <FrameSkeleton />;

  return (
    <UserContext value={user}>
      <div className={frame}>
        <section aria-label="Your account" className="panel">
          <p className="truncate type-h3">
            {user.firstName} {user.lastName}
          </p>
          <p className="truncate type-small text-ink-soft">{user.email}</p>
          <nav aria-label="Account pages" className="mt-4">
            <ul className="flex flex-wrap gap-1 lg:flex-col">
              {[...pages, ...(user.role === "ADMIN" ? [adminPage] : [])].map(({ label, href }) => (
                <li key={href}>
                  <Link
                    href={href}
                    aria-current={
                      pathname === href ? "page" : isInside(pathname, href) || undefined
                    }
                    className={cn(
                      "flex min-h-11 items-center rounded-sm px-3 font-medium hover:bg-mist",
                      isInside(pathname, href) && "bg-indigo-wash text-indigo hover:bg-indigo-wash",
                    )}
                  >
                    {label}
                  </Link>
                </li>
              ))}
              <li>
                <LogoutButton />
              </li>
            </ul>
          </nav>
        </section>
        <div className="panel">{children}</div>
      </div>
    </UserContext>
  );
}

const frame = "grid grid-cols-1 items-start gap-3 lg:grid-cols-[17rem_minmax(0,1fr)] lg:gap-4";

function LogoutButton() {
  const logout = useLogout();
  return (
    <>
      <Button
        variant="quiet"
        loading={logout.isPending}
        onClick={() => logout.mutate()}
        className="w-full justify-start px-3 font-medium"
      >
        Log out
      </Button>
      {logout.isError && (
        <p role="alert" className="px-3 py-1 type-small font-medium text-madder">
          You are still logged in. Check your connection and try again.
        </p>
      )}
    </>
  );
}

export const FrameSkeleton = () => (
  <div role="status" className={frame}>
    <span className="sr-only">Loading your account</span>
    <div className="space-y-3 panel">
      <Skeleton className="h-6 w-32" />
      <Skeleton className="h-5 w-44" />
      <Skeleton className="h-11 w-full" />
    </div>
    <div className="space-y-5 panel">
      <Skeleton className="h-8 w-44" />
      <Skeleton className="h-12 w-full max-w-xl" />
      <Skeleton className="h-12 w-full max-w-xl" />
      <Skeleton className="h-11 w-36" />
    </div>
  </div>
);
