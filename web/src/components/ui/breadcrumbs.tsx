import { ChevronRight } from "lucide-react";
import Link from "next/link";

type BreadcrumbsProps = {
  /** From the top down. The last one is the current page and is never a link. */
  items: { label: string; href?: string }[];
};

export function Breadcrumbs({ items }: BreadcrumbsProps) {
  return (
    <nav aria-label="You are here">
      <ol className="flex flex-wrap items-center gap-x-1 type-small text-ink-soft">
        {items.map(({ label, href }, index) => {
          return (
            <li
              key={index}
              // On phones, a fifth step would start a second line that only repeats the heading below.
              className="flex min-w-0 items-center gap-1 max-sm:nth-[n+5]:hidden"
            >
              {index > 0 && <ChevronRight aria-hidden className="size-3.5 shrink-0" />}
              {index === items.length - 1 || !href ? (
                <span aria-current="page" className="py-1.5 text-ink">
                  {label}
                </span>
              ) : (
                <Link href={href} className="py-1.5 underline-offset-4 hover:underline">
                  {label}
                </Link>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
