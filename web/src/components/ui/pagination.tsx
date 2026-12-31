import { ChevronLeft, ChevronRight } from "lucide-react";
import NextLink from "next/link";
import type { ComponentProps, ComponentType } from "react";
import { cn } from "@/lib/cn";
import { pageNumbers } from "@/lib/page-numbers";

type PaginationProps = {
  current: number;
  total: number;
  href: (page: number) => string;
  /** Replaces the normal link, for a list that changes in its own way. */
  link?: ComponentType<ComponentProps<typeof NextLink> & { href: string }>;
};

export function Pagination({ current, total, href, link: Link = NextLink }: PaginationProps) {
  if (total <= 1) return null;
  const cell = "grid h-11 min-w-11 place-items-center rounded-sm px-2 font-semibold tabular-nums";
  const step = cn(cell, "grid-flow-col gap-1 border border-line-strong px-3 hover:border-ink");

  return (
    <nav aria-label="Pages" className="flex items-center justify-center gap-1 sm:gap-2">
      {current > 1 && (
        <Link href={href(current - 1)} rel="prev" className={step}>
          <ChevronLeft aria-hidden className="size-4" />
          <span className="max-sm:sr-only">Previous</span>
        </Link>
      )}
      <ol className="flex items-center gap-1">
        {pageNumbers(current, total).map((page, index) => (
          <li key={page === "gap" ? `gap-${index}` : page}>
            {page === "gap" ? (
              <span className="px-1 text-ink-soft">…</span>
            ) : (
              <Link
                href={href(page)}
                aria-label={`Page ${page}`}
                aria-current={page === current ? "page" : undefined}
                className={cn(cell, page === current ? "bg-ink text-white" : "hover:bg-mist")}
              >
                {page}
              </Link>
            )}
          </li>
        ))}
      </ol>
      {current < total && (
        <Link href={href(current + 1)} rel="next" className={step}>
          <span className="max-sm:sr-only">Next</span>
          <ChevronRight aria-hidden className="size-4" />
        </Link>
      )}
    </nav>
  );
}
