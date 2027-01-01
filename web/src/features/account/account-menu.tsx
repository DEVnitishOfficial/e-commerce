"use client";

import { ChevronDown, User as UserIcon } from "lucide-react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Popover } from "radix-ui";
import { Suspense } from "react";
import { headerAction } from "@/components/layout/header";
import type { User } from "@/lib/api/types";
import { routes } from "@/lib/routes";
import { useLogout } from "./use-logout";
import { useUser } from "./user";

/** The header's account control: "Log in" for visitors, and a panel for customers. */
export function AccountMenu() {
  return (
    <Suspense fallback={<HeaderLink href={routes.account} label="Account" />}>
      <CurrentAccount />
    </Suspense>
  );
}

const HeaderLink = ({ href, label }: { href: string; label: string }) => (
  <Link href={href} className={headerAction}>
    <UserIcon aria-hidden className="size-5.5" />
    <span className="max-md:sr-only">{label}</span>
  </Link>
);

function CurrentAccount() {
  const { data: user } = useUser();
  const pathname = usePathname();
  const search = useSearchParams().toString();

  if (user) return <CustomerMenu user={user} />;
  // Until we know, show a link that is right in both cases.
  if (user === undefined) return <HeaderLink href={routes.account} label="Account" />;

  const onLoginPage = pathname === "/login" || pathname === "/signup";
  const here = search ? `${pathname}?${search}` : pathname;
  return <HeaderLink href={routes.login(onLoginPage ? undefined : here)} label="Log in" />;
}

const links = [
  { label: "My profile", href: routes.account },
  { label: "My orders", href: routes.orders() },
  { label: "My addresses", href: routes.addresses },
  { label: "Password", href: routes.password },
];
const adminLink = { label: "Shop admin", href: routes.adminOrders() };
const item =
  "flex min-h-11 w-full cursor-pointer items-center rounded-sm px-3 text-left hover:bg-mist";

function CustomerMenu({ user }: { user: User }) {
  const logout = useLogout();

  return (
    <Popover.Root>
      <Popover.Trigger className={`${headerAction} data-[state=open]:bg-white/12`}>
        <UserIcon aria-hidden className="size-5.5" />
        <span className="sr-only">Account of </span>
        <span className="max-w-28 truncate max-md:sr-only">{user.firstName}</span>
        <ChevronDown aria-hidden className="size-4 max-md:hidden" />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          aria-label="Your account"
          align="end"
          sideOffset={6}
          collisionPadding={12}
          className="on-light z-40 w-64 animate-fade-in rounded-md border border-line bg-white p-2 shadow-float"
        >
          <div className="border-b border-line px-3 pt-1 pb-3">
            <p className="truncate font-semibold">
              {user.firstName} {user.lastName}
            </p>
            <p className="truncate type-small text-ink-soft">{user.email}</p>
          </div>
          <ul className="border-b border-line py-1">
            {[...links, ...(user.role === "ADMIN" ? [adminLink] : [])].map(({ label, href }) => (
              <li key={href}>
                <Popover.Close asChild>
                  <Link href={href} className={item}>
                    {label}
                  </Link>
                </Popover.Close>
              </li>
            ))}
          </ul>
          {/* The panel stays open until it has worked, so a problem can be shown here. */}
          <button
            type="button"
            aria-disabled={logout.isPending}
            className={`mt-1 ${item}`}
            onClick={() => !logout.isPending && logout.mutate()}
          >
            {logout.isPending ? "Logging out…" : "Log out"}
          </button>
          {logout.isError && (
            <p role="alert" className="px-3 pb-2 type-small font-medium text-madder">
              You are still logged in. Check your connection and try again.
            </p>
          )}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
