import { Package, ShoppingBag, User } from "lucide-react";
import Link from "next/link";
import { routes } from "@/lib/routes";
import { Logo } from "./logo";
import { MainNav } from "./main-nav";
import { MobileMenu } from "./mobile-menu";
import { SearchForm } from "./search-form";

const actions = [
  { label: "Account", href: routes.account, icon: User, className: "" },
  { label: "Orders", href: routes.orders, icon: Package, className: "max-lg:hidden" },
  { label: "Bag", href: routes.cart, icon: ShoppingBag, className: "" },
];

export function Header() {
  return (
    <header className="sticky top-0 z-30">
      <div className="on-dark bg-indigo-deep text-white">
        <div className="page-gutter flex flex-wrap items-center gap-x-2 pb-3 md:h-17 md:flex-nowrap md:gap-x-6 md:pb-0">
          <MobileMenu />
          <Logo className="max-md:py-4" />
          <SearchForm className="order-last w-full md:order-none md:w-auto md:flex-1 lg:mx-4" />
          <nav aria-label="Shortcuts" className="-mr-2 flex max-md:ml-auto">
            {actions.map(({ label, href, icon: Icon, className }) => (
              <Link
                key={label}
                href={href}
                className={`flex h-11 items-center gap-2 rounded-sm px-2.5 font-medium transition-colors hover:bg-white/12 lg:px-3 ${className}`}
              >
                <Icon aria-hidden className="size-5.5" />
                <span className="max-md:sr-only">{label}</span>
              </Link>
            ))}
          </nav>
        </div>
        <div aria-hidden className="selvedge" />
      </div>
      <div className="border-b border-line bg-white max-lg:hidden">
        <div className="page-gutter flex h-12 items-center justify-between">
          <MainNav />
          <p className="type-small text-ink-soft max-xl:hidden">
            Free delivery on every order. Pay in cash when it arrives.
          </p>
        </div>
      </div>
    </header>
  );
}
