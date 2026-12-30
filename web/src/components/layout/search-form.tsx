import { Search } from "lucide-react";
import Form from "next/form";
import { cn } from "@/lib/cn";
import { sections } from "./navigation";

/**
 * A normal form, so searching works even before the page's scripts have loaded.
 * Its controls are light but sit in the dark header, so they need the indigo focus outline.
 */
export function SearchForm({ className }: { className?: string }) {
  return (
    <Form
      action="/products"
      role="search"
      className={cn("flex h-11 min-w-0 overflow-hidden rounded-md bg-white text-ink", className)}
    >
      <select
        name="category"
        aria-label="Search in"
        className="border-r border-line bg-mist px-3 type-small font-medium -outline-offset-4! focus-visible:outline-indigo max-md:hidden"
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
        aria-label="Search for products"
        placeholder="Search for shirts, sarees, shoes and more"
        className="min-w-0 flex-1 px-3.5 -outline-offset-4! placeholder:text-ink-soft focus-visible:outline-indigo"
      />
      <button
        type="submit"
        aria-label="Search"
        className="grid w-13 shrink-0 place-items-center bg-marigold text-ink -outline-offset-4! transition-colors hover:bg-marigold-wash focus-visible:outline-indigo"
      >
        <Search aria-hidden className="size-5" />
      </button>
    </Form>
  );
}
