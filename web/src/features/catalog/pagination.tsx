import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/cn";
import { routes, type ProductQuery } from "@/lib/routes";
import { ListLink } from "./filter-state";
import { pageNumbers } from "./filters";

type PaginationProps = { filters: ProductQuery; current: number; total: number };

export function Pagination({ filters, current, total }: PaginationProps) {
  if (total <= 1) return null;
  const link = (page: number) => routes.products({ ...filters, page });
  const cell = "grid h-11 min-w-11 place-items-center rounded-sm px-2 font-semibold tabular-nums";
  const step = cn(cell, "grid-flow-col gap-1 border border-line-strong px-3 hover:border-ink");

  return (
    <nav aria-label="Pages" className="flex items-center justify-center gap-1 sm:gap-2">
      {current > 1 && (
        <ListLink href={link(current - 1)} rel="prev" className={step}>
          <ChevronLeft aria-hidden className="size-4" />
          <span className="max-sm:sr-only">Previous</span>
        </ListLink>
      )}
      <ol className="flex items-center gap-1">
        {pageNumbers(current, total).map((page, index) => (
          <li key={page === "gap" ? `gap-${index}` : page}>
            {page === "gap" ? (
              <span className="px-1 text-ink-soft">…</span>
            ) : (
              <ListLink
                href={link(page)}
                aria-label={`Page ${page}`}
                aria-current={page === current ? "page" : undefined}
                className={cn(cell, page === current ? "bg-ink text-white" : "hover:bg-mist")}
              >
                {page}
              </ListLink>
            )}
          </li>
        ))}
      </ol>
      {current < total && (
        <ListLink href={link(current + 1)} rel="next" className={step}>
          <span className="max-sm:sr-only">Next</span>
          <ChevronRight aria-hidden className="size-4" />
        </ListLink>
      )}
    </nav>
  );
}
