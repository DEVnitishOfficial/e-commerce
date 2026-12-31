import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { routes } from "@/lib/routes";
import { useUser } from "./user";

/**
 * The customer, for pages that need one. Visitors go to the login page first and then come back. This is
 * only for convenience: the API checks every request and never trusts the page.
 */
export function useRequireLogin() {
  const query = useUser();
  const pathname = usePathname();
  const router = useRouter();
  const isVisitor = query.data === null;

  useEffect(() => {
    if (isVisitor) router.replace(routes.login(pathname));
  }, [isVisitor, pathname, router]);

  return query;
}
