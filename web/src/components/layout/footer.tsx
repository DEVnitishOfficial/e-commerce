import Link from "next/link";
import { routes } from "@/lib/routes";
import { site } from "@/lib/site";
import { Logo } from "./logo";
import { saleLink, sections } from "./navigation";

const columns = [
  ...sections.map(({ label, links }) => ({ label, links: links.slice(0, 5) })),
  {
    label: "Your account",
    links: [
      { label: "Profile", href: routes.account },
      { label: "Orders and delivery", href: routes.orders() },
      { label: "Wishlist", href: routes.wishlist() },
      { label: "Shopping bag", href: routes.cart },
      saleLink,
    ],
  },
];

export function Footer() {
  return (
    <footer className="on-dark mt-auto bg-indigo-deep text-white">
      <div aria-hidden className="selvedge" />
      <div className="page-gutter grid gap-x-8 gap-y-10 py-14 lg:grid-cols-[1.4fr_3fr] lg:py-18">
        <div>
          <Logo className="text-4xl" />
          <p className="mt-4 max-w-xs text-white/80">{site.description}</p>
        </div>
        <div className="grid grid-cols-2 gap-x-6 gap-y-9 sm:grid-cols-4">
          {columns.map(({ label, links }) => (
            <nav key={label} aria-label={label}>
              <h2 className="font-semibold">{label}</h2>
              <ul className="mt-3">
                {links.map((link) => (
                  <li key={link.href}>
                    <Link
                      href={link.href}
                      className="inline-block py-1.5 type-small text-white/80 underline-offset-4 hover:text-white hover:underline"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>
      </div>
      <p className="page-gutter border-t border-white/20 py-5 type-small text-white/80">
        Prices are in Indian rupees. We deliver within India.
      </p>
    </footer>
  );
}
