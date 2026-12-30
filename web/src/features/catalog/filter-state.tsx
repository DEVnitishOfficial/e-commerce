"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  createContext,
  use,
  useOptimistic,
  useTransition,
  type ComponentProps,
  type ReactNode,
} from "react";
import { cn } from "@/lib/cn";
import { routes, type ProductQuery } from "@/lib/routes";
import { changeFilters } from "./filters";

type FilterState = {
  /** What the customer chose. It changes at once, before the new list has arrived. */
  filters: ProductQuery;
  pending: boolean;
  apply: (change: ProductQuery) => void;
  open: (href: string) => void;
};

const FilterContext = createContext<FilterState | null>(null);

export function useFilters() {
  const state = use(FilterContext);
  if (!state) throw new Error("useFilters needs a FilterProvider around it");
  return state;
}

export function FilterProvider({
  filters: current,
  children,
}: {
  filters: ProductQuery;
  children: ReactNode;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [filters, setFilters] = useOptimistic(current);

  const apply = (change: ProductQuery) =>
    startTransition(() => {
      const next = changeFilters(filters, change);
      setFilters(next);
      // Stay at the filters, so several can be chosen one after another.
      router.push(routes.products(next), { scroll: false });
    });
  const open = (href: string) => startTransition(() => router.push(href));

  return <FilterContext value={{ filters, pending, apply, open }}>{children}</FilterContext>;
}

/** A normal link to another version of this list. The old list stays, dimmed, until the new one is ready. */
export function ListLink({ href, ...props }: ComponentProps<typeof Link> & { href: string }) {
  const { open } = useFilters();
  return (
    <Link
      href={href}
      onNavigate={(event) => {
        event.preventDefault();
        open(href);
      }}
      {...props}
    />
  );
}

export function ListArea({ children, className }: { children: ReactNode; className?: string }) {
  const { pending } = useFilters();
  return (
    <div
      aria-busy={pending}
      className={cn("transition-opacity", pending && "opacity-50 delay-150", className)}
    >
      {children}
    </div>
  );
}
