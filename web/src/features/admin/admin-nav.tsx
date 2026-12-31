"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/cn";
import { routes } from "@/lib/routes";

const pages = [
  { label: "Orders", href: routes.adminOrders() },
  { label: "Products", href: routes.adminProducts() },
  { label: "Customers", href: routes.adminCustomers() },
  { label: "Reviews", href: routes.adminReviews() },
];

/** The parts of the shop admin, above every admin page. */
export function AdminNav() {
  const pathname = usePathname();
  return (
    <nav aria-label="Shop admin" className="mb-3 rounded-md bg-white lg:mb-4">
      <ul className="flex px-1 sm:gap-2 sm:px-3">
        {pages.map(({ label, href }) => {
          const isHere = pathname === href;
          return (
            <li key={href} className="max-sm:flex-1">
              <Link
                href={href}
                aria-current={isHere ? "page" : undefined}
                className={cn(
                  "flex h-12 items-center justify-center border-b-3 px-1 font-semibold transition-colors max-sm:type-small max-sm:font-semibold sm:px-3",
                  isHere || pathname.startsWith(`${href}/`)
                    ? "border-indigo text-indigo"
                    : "border-transparent hover:border-line-strong",
                )}
              >
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
