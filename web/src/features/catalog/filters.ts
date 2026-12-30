import { formatPrice } from "../../lib/format.ts";
import { sortOrders, type ProductQuery } from "../../lib/routes.ts";
import type { Category } from "./types.ts";

type SearchParams = Record<string, string | string[] | undefined>;

const first = (value: string | string[] | undefined) =>
  (Array.isArray(value) ? value[0] : value)?.trim() || undefined;

const wholeNumber = (value: string | string[] | undefined, min: number, max: number) => {
  const number = Number(first(value) ?? NaN);
  return Number.isInteger(number) && number >= min && number <= max ? number : undefined;
};

// The API accepts at most 200 characters.
const list = (value: string | string[] | undefined, format: (item: string) => string) => {
  const items = [value]
    .flat()
    .join(",")
    .split(",")
    .map((item) => format(item.trim()))
    .filter(Boolean);
  const unique = [...new Set(items)];
  while (unique.join(",").length > 200) unique.pop();
  return unique.length ? unique : undefined;
};

const inOrder = (filters: ProductQuery): ProductQuery => {
  const { minPrice, maxPrice } = filters;
  if (minPrice === undefined || maxPrice === undefined || minPrice <= maxPrice) return filters;
  return { ...filters, minPrice: maxPrice, maxPrice: minPrice };
};

/** Reads the filters from the address. Anyone can edit an address, so wrong values are ignored. */
export function parseFilters(params: SearchParams): ProductQuery {
  const query = first(params.query)?.slice(0, 100).trim();
  const category = first(params.category)?.toLowerCase();
  const sort = first(params.sort);

  return inOrder({
    query: query && query.length >= 2 ? query : undefined,
    category: category && /^[a-z0-9-]+(\/[a-z0-9-]+){0,2}$/.test(category) ? category : undefined,
    color: list(params.color, (name) => name.toLowerCase()),
    size: list(params.size, (name) => name.toUpperCase()),
    minPrice: wholeNumber(params.minPrice, 1, 10_000_000),
    maxPrice: wholeNumber(params.maxPrice, 1, 10_000_000),
    minDiscount: wholeNumber(params.minDiscount, 1, 100),
    stock: first(params.stock) === "in_stock" ? "in_stock" : undefined,
    sort: sortOrders.find((order) => order === sort),
    page: wholeNumber(params.page, 1, 100_000),
  });
}

/** Any change starts again at page 1, because the old page may no longer exist. */
export const changeFilters = (filters: ProductQuery, change: ProductQuery): ProductQuery =>
  inOrder({ ...filters, ...change, page: undefined });

/** The change that removes every filter, but keeps the search, the category and the order. */
export const noFilters: ProductQuery = {
  color: undefined,
  size: undefined,
  minPrice: undefined,
  maxPrice: undefined,
  minDiscount: undefined,
  stock: undefined,
};

export const toggle = (values: string[] | undefined, value: string) => {
  const next = values?.includes(value)
    ? values.filter((item) => item !== value)
    : [...(values ?? []), value];
  return next.length ? next : undefined;
};

export const capitalise = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

const priceLabel = ({ minPrice, maxPrice }: ProductQuery) => {
  if (minPrice === undefined) return `Up to ${formatPrice(maxPrice ?? 0)}`;
  if (maxPrice === undefined) return `From ${formatPrice(minPrice)}`;
  return `${formatPrice(minPrice)} to ${formatPrice(maxPrice)}`;
};

export type ActiveFilter = { label: string; remove: ProductQuery };

/** The removable labels above the list. "remove" is the change that takes the filter away. */
export function activeFilters(filters: ProductQuery): ActiveFilter[] {
  const { color = [], size = [], minPrice, maxPrice, minDiscount, stock } = filters;
  return [
    ...color.map((name) => ({ label: capitalise(name), remove: { color: toggle(color, name) } })),
    ...size.map((name) => ({ label: `Size ${name}`, remove: { size: toggle(size, name) } })),
    ...(minPrice !== undefined || maxPrice !== undefined
      ? [{ label: priceLabel(filters), remove: { minPrice: undefined, maxPrice: undefined } }]
      : []),
    ...(minDiscount
      ? [{ label: `${minDiscount}% off or more`, remove: { minDiscount: undefined } }]
      : []),
    ...(stock ? [{ label: "In stock", remove: { stock: undefined } }] : []),
  ];
}

/** From the top category down to the one at "path". Empty when there is no such category. */
export function findTrail(categories: Category[], path: string | undefined): Category[] {
  if (!path) return [];
  const parent = categories.find(
    (category) => path === category.path || path.startsWith(`${category.path}/`),
  );
  if (!parent) return [];
  if (parent.path === path) return [parent];
  const rest = findTrail(parent.children, path);
  return rest.length ? [parent, ...rest] : [];
}

/** The list's heading and browser title. */
export function listTitle(filters: ProductQuery, trail: Category[]): string {
  const { query, category, sort, minDiscount, maxPrice, minPrice } = filters;
  if (query) return `Results for “${query}”`;
  if (category) return trail.at(-1)?.name ?? "Products";
  if (minDiscount) return "Sale";
  if (maxPrice && !minPrice) return `Under ${formatPrice(maxPrice)}`;
  return sort === "newest" ? "New arrivals" : "All products";
}

/** First, last and the pages around the current one, such as 1 … 4 5 6 … 12. */
export function pageNumbers(current: number, total: number): (number | "gap")[] {
  const pages: (number | "gap")[] = [];
  for (let page = 1; page <= total; page++) {
    const near = Math.abs(page - current) <= 1 || page === 1 || page === total;
    // A gap that hides a single page would take as much room as the page itself.
    const only = (page === 2 && current === 4) || (page === total - 1 && current === total - 3);
    if (near || only) pages.push(page);
    else if (pages.at(-1) !== "gap") pages.push("gap");
  }
  return pages;
}
