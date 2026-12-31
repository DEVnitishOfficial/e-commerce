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
  const cell =
    "grid h-11 place-items-center rounded-sm font-semibold tabular-nums sm:min-w-11 sm:px-2";
  // A phone has no room for these. The numbers there always include the pages next to this one.
  const step = cn(
    cell,
    "grid-flow-col gap-1 border border-line-strong hover:border-ink max-sm:hidden sm:px-3",
  );

  return (
    <nav aria-label="Pages" className="flex items-center justify-center gap-2">
      {current > 1 && (
        <Link href={href(current - 1)} rel="prev" className={step}>
          <ChevronLeft aria-hidden className="size-4" />
          Previous
        </Link>
      )}
      <ol className="flex items-center justify-center max-sm:w-full sm:gap-1">
        {pageNumbers(current, total).map((page, index) => (
          <li
            key={page === "gap" ? `gap-${index}` : page}
            className="text-center max-sm:max-w-11 max-sm:min-w-0 max-sm:flex-1"
          >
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
          Next
          <ChevronRight aria-hidden className="size-4" />
        </Link>
      )}
    </nav>
  );
}
