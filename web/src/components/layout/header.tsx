import { Search, ShoppingBag, User } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { routes } from "@/lib/routes";
import { Logo } from "./logo";
import { MainNav } from "./main-nav";
import { MobileMenu } from "./mobile-menu";

const actions = [
  { label: "Search", href: routes.search, icon: Search, className: "" },
  { label: "My account", href: routes.account, icon: User, className: "max-sm:hidden" },
  { label: "Shopping bag", href: routes.cart, icon: ShoppingBag, className: "" },
];

export function Header() {
  return (
    <>
      <aside aria-label="Delivery and payment">
        <p className="on-dark bg-indigo-deep px-4 pt-2 pb-1.5 text-center type-caption font-medium text-white">
          Free delivery on every order. Pay in cash when it arrives.
        </p>
        <div aria-hidden className="selvedge" />
      </aside>
      <header className="sticky top-0 z-30 border-b border-line bg-white">
        <div className="page-gutter flex h-17 items-center gap-2 lg:gap-8">
          <MobileMenu />
          <Logo />
          <MainNav />
          <div className="-mr-3 ml-auto flex">
            {actions.map(({ label, href, icon: Icon, className }) => (
              <Button key={label} asChild variant="quiet" size="icon" className={className}>
                <Link href={href} aria-label={label}>
                  <Icon aria-hidden />
                </Link>
              </Button>
            ))}
          </div>
        </div>
      </header>
    </>
  );
}
