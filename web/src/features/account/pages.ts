import type { User } from "@/lib/api/types";
import { routes } from "@/lib/routes";

const pages = [
  { label: "My profile", href: routes.account },
  { label: "My orders", href: routes.orders() },
  { label: "My wishlist", href: routes.wishlist() },
  { label: "My addresses", href: routes.addresses },
  { label: "Password", href: routes.password },
];
const adminPage = { label: "Shop admin", href: routes.adminDashboard() };

/** The links in the header's account panel and beside every account page. */
export const accountPages = ({ role }: User) => (role === "ADMIN" ? [...pages, adminPage] : pages);
