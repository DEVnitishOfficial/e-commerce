"use client";

import { X } from "lucide-react";
import { useId } from "react";
import { sortOrders, type SortOrder } from "@/lib/routes";
import { useFilters } from "./filter-state";
import { activeFilters, noFilters } from "./filters";

const sortLabels: Record<SortOrder, string> = {
  newest: "Newest",
  price_low: "Price: low to high",
  price_high: "Price: high to low",
  discount: "Biggest discount",
};

export function SortSelect() {
  const { filters, apply } = useFilters();
  const id = useId();
  return (
    <div className="flex min-w-0 items-center gap-2">
      <label htmlFor={id} className="type-small whitespace-nowrap text-ink-soft max-sm:sr-only">
        Sort by
      </label>
      <select
        id={id}
        value={filters.sort ?? "newest"}
        onChange={(event) =>
          apply({ sort: sortOrders.find((order) => order === event.target.value) })
        }
        className="h-11 min-w-0 cursor-pointer rounded-sm border border-line-strong bg-white px-3 type-small font-semibold hover:border-ink"
      >
        {sortOrders.map((order) => (
          <option key={order} value={order}>
            {sortLabels[order]}
          </option>
        ))}
      </select>
    </div>
  );
}

/** What the list is narrowed down by. Pressing a label takes that filter away. */
export function ActiveFilters() {
  const { filters, apply } = useFilters();
  const active = activeFilters(filters);
  if (!active.length) return null;

  return (
    <ul aria-label="Chosen filters" className="flex flex-wrap items-center gap-2">
      {active.map(({ label, remove }) => (
        <li key={label}>
          <button
            type="button"
            onClick={() => apply(remove)}
            className="flex h-11 items-center gap-1.5 rounded-sm bg-indigo-wash px-3 type-small font-semibold text-indigo transition-colors hover:bg-indigo hover:text-white lg:h-8.5"
          >
            <span className="sr-only">Remove filter: </span>
            {label}
            <X aria-hidden className="size-4" />
          </button>
        </li>
      ))}
      {active.length > 1 && (
        <li>
          <ClearButton />
        </li>
      )}
    </ul>
  );
}

export function ClearButton() {
  const { apply } = useFilters();
  return (
    <button
      type="button"
      onClick={() => apply(noFilters)}
      className="h-11 px-2 type-small link-stitch lg:h-8.5"
    >
      Clear all filters
    </button>
  );
}
