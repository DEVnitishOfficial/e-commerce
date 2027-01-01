"use client";

import { ChevronLeft } from "lucide-react";
import type { Category, FilterValues } from "@/lib/api/types";
import { cn } from "@/lib/cn";
import { routes } from "@/lib/routes";
import { useFilters, ListLink } from "./filter-state";
import { changeFilters } from "./filters";

type CategoryLinksProps = {
  categories: Category[];
  /** From the top category to the chosen one. */
  trail: Category[];
  counts: FilterValues["categories"];
};

/** Goes up and down the categories, and keeps the other filters. */
export function CategoryLinks({ categories, trail, counts }: CategoryLinksProps) {
  const { filters } = useFilters();
  const current = trail.at(-1);
  // At the lowest level, show its neighbours instead of an empty list.
  const parent = current && !current.children.length ? trail.at(-2) : current;
  const above = [
    ...(current ? [{ name: "All categories", path: undefined }] : []),
    ...trail.slice(0, parent ? trail.indexOf(parent) : 0),
  ];

  // Sizes mean different things in each category: 8 is a shoe, 32 is a waist.
  const link = (category: string | undefined) =>
    routes.products(changeFilters(filters, { category, size: undefined }));
  const countOf = (path: string) =>
    counts
      .filter((entry) => entry.path === path || entry.path.startsWith(`${path}/`))
      .reduce((total, { count }) => total + count, 0);
  const row = "flex min-h-11 items-center gap-1.5 rounded-sm type-small hover:bg-mist lg:min-h-8.5";

  return (
    <nav aria-label="Categories" className="pb-4">
      <p className="mb-2 font-semibold">Category</p>
      <ul>
        {above.map(({ name, path }) => (
          <li key={path ?? ""}>
            <ListLink href={link(path)} className={cn(row, "text-ink-soft")}>
              <ChevronLeft aria-hidden className="size-4" />
              {name}
            </ListLink>
          </li>
        ))}
        {parent && (
          <li>
            <ListLink
              href={link(parent.path)}
              aria-current={parent === current ? "page" : undefined}
              className={cn(row, "font-semibold")}
            >
              {parent.name}
            </ListLink>
          </li>
        )}
        {(parent?.children ?? categories)
          .map((category) => ({ ...category, count: countOf(category.path) }))
          .filter(({ count, path }) => count > 0 || path === current?.path)
          .map(({ path, name, count }) => (
            <li key={path} className={parent && "pl-4"}>
              <ListLink
                href={link(path)}
                aria-current={path === current?.path ? "page" : undefined}
                className={cn(row, path === current?.path && "font-semibold text-indigo")}
              >
                {name}
                <span className="type-caption font-normal text-ink-soft tabular-nums">
                  {count}
                  <span className="sr-only"> products</span>
                </span>
              </ListLink>
            </li>
          ))}
      </ul>
    </nav>
  );
}
