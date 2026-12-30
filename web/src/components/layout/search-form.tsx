"use client";

import { Search } from "lucide-react";
import Form from "next/form";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { cn } from "@/lib/cn";
import { sections } from "./navigation";

/**
 * A normal form, so searching works even before the page's scripts have loaded.
 * Its controls are light but sit in the dark header, so "on-light" gives them the indigo focus outline.
 */
export function SearchForm({ className }: { className?: string }) {
  return (
    <Form
      action="/products"
      role="search"
      className={cn(
        "on-light flex h-11 min-w-0 overflow-hidden rounded-md bg-white text-ink",
        className,
      )}
    >
      <Suspense fallback={<Fields />}>
        <CurrentSearch />
      </Suspense>
      <button
        type="submit"
        aria-label="Search"
        className="grid w-13 shrink-0 place-items-center bg-marigold text-ink -outline-offset-4! transition-colors hover:bg-marigold-wash"
      >
        <Search aria-hidden className="size-5" />
      </button>
    </Form>
  );
}

/** Shows what was searched for, so it can be corrected instead of typed again. */
function CurrentSearch() {
  const params = useSearchParams();
  const query = params.get("query") ?? "";
  // Someone browsing dresses who searches for "watch" expects the whole shop.
  const category = query ? (params.get("category")?.split("/")[0] ?? "") : "";
  return <Fields key={`${category}|${query}`} query={query} category={category} />;
}

function Fields({ query, category }: { query?: string; category?: string }) {
  return (
    <>
      <select
        name="category"
        aria-label="Search in"
        defaultValue={category}
        className="border-r border-line bg-mist px-3 type-small font-medium -outline-offset-4! max-md:hidden"
      >
        <option value="">All</option>
        {sections.map(({ label }) => (
          <option key={label} value={label.toLowerCase()}>
            {label}
          </option>
        ))}
      </select>
      <input
        type="search"
        name="query"
        required
        minLength={2}
        maxLength={100}
        defaultValue={query}
        aria-label="Search for products"
        placeholder="Search for shirts, sarees, shoes and more"
        className="min-w-0 flex-1 px-3.5 -outline-offset-4! placeholder:text-ink-soft"
      />
    </>
  );
}
