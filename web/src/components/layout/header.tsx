import { Heart, Package } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { routes } from "@/lib/routes";
import { Logo } from "./logo";
import { MainNav } from "./main-nav";
import { MobileMenu } from "./mobile-menu";
import { SearchForm } from "./search-form";

/** The look of every control on the right of the header. */
export const headerAction =
  "flex h-11 items-center gap-2 rounded-sm px-2.5 font-medium transition-colors hover:bg-white/12 lg:px-3";

type HeaderProps = {
  /** These two depend on who is logged in, so the page passes them in. */
  account: ReactNode;
  bag: ReactNode;
};

export function Header({ account, bag }: HeaderProps) {
  return (
    <header className="sticky top-0 z-30">
      <div className="on-dark bg-indigo-deep text-white">
        <div className="page-gutter flex flex-wrap items-center gap-x-2 pb-3 md:h-17 md:flex-nowrap md:gap-x-6 md:pb-0">
          <MobileMenu />
          <Logo className="max-md:py-4" />
          <SearchForm className="order-last w-full md:order-none md:w-auto md:flex-1 lg:mx-4" />
          <nav aria-label="Shortcuts" className="-mr-2 flex max-md:ml-auto">
            {account}
            <Link href={routes.orders()} className={`${headerAction} max-lg:hidden`}>
              <Package aria-hidden className="size-5.5" />
              Orders
            </Link>
            <Link href={routes.wishlist()} className={`${headerAction} max-lg:hidden`}>
              <Heart aria-hidden className="size-5.5" />
              <span className="max-xl:sr-only">Wishlist</span>
            </Link>
            {bag}
          </nav>
        </div>
        <div aria-hidden className="selvedge" />
      </div>
      <div className="border-b border-line bg-white max-lg:hidden">
        <div className="page-gutter flex h-12 items-center justify-between">
          <MainNav />
          <p className="type-small text-ink-soft max-xl:hidden">
            Free delivery on every order. Cash on delivery available.
          </p>
        </div>
      </div>
    </header>
  );
}
