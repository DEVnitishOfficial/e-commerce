import Link from "next/link";
import type { ReactNode } from "react";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { Button } from "@/components/ui/button";
import { Message } from "@/components/ui/message";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/cn";
import { routes, type ProductQuery } from "@/lib/routes";
import { getCategories, getFilterValues, getProducts } from "./api";
import { CategoryLinks } from "./category-links";
import { FilterColumn, FilterDialog } from "./filter-panel";
import { FilterProvider, ListArea, ListLink } from "./filter-state";
import { activeFilters, findTrail, listTitle } from "./filters";
import { ActiveFilters, ClearButton, SortSelect } from "./list-controls";
import { Pagination } from "@/components/ui/pagination";
import { ProductGrid, ProductGridSkeleton } from "./product-grid";

// Fills complete rows of 2, 3 and 4 products.
const PAGE_SIZE = 24;

const Columns = ({ side, children }: { side: ReactNode; children: ReactNode }) => (
  <div
    className={cn(
      "grid grid-cols-1 items-start gap-3 lg:gap-4",
      side && "lg:grid-cols-[17rem_minmax(0,1fr)]",
    )}
  >
    {side}
    {children}
  </div>
);

export async function ProductList({ filters }: { filters: ProductQuery }) {
  const [page, values, categories] = await Promise.all([
    getProducts(filters, PAGE_SIZE),
    getFilterValues(filters),
    getCategories(),
  ]);
  const trail = findTrail(categories, filters.category);
  const title = listTitle(filters, trail);
  const first = (page.currentPage - 1) * PAGE_SIZE + 1;
  // A search without any result has nothing to filter.
  const canFilter = page.totalItems > 0 || activeFilters(filters).length > 0;
  const links = <CategoryLinks categories={categories} trail={trail} counts={values.categories} />;

  return (
    <FilterProvider filters={filters}>
      <Breadcrumbs
        items={[
          { label: "Home", href: routes.home },
          ...trail.map(({ name, path }) => ({
            label: name,
            href: routes.products({ category: path }),
          })),
          ...(trail.length && !filters.query ? [] : [{ label: title }]),
        ]}
      />
      <Columns side={canFilter && <FilterColumn values={values}>{links}</FilterColumn>}>
        <div className="space-y-4 panel">
          <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
            <div className="min-w-0">
              <h1 className="type-h2 wrap-anywhere">{title}</h1>
              <p role="status" className="mt-1 type-small text-ink-soft">
                {page.content.length > 0
                  ? `${first} to ${first + page.content.length - 1} of ${page.totalItems} products`
                  : "0 products"}
              </p>
            </div>
            {canFilter && (
              <div className="flex min-w-0 gap-2 max-sm:w-full max-sm:justify-between">
                <FilterDialog values={values}>{links}</FilterDialog>
                <SortSelect />
              </div>
            )}
          </div>
          <ActiveFilters />
          <ListArea className="space-y-10">
            {page.content.length > 0 ? (
              <>
                <ProductGrid products={page.content} />
                <Pagination
                  current={page.currentPage}
                  total={page.totalPages}
                  href={(next) => routes.products({ ...filters, page: next })}
                  link={ListLink}
                />
              </>
            ) : (
              <NothingFound filters={filters} pastTheEnd={page.totalItems > 0} />
            )}
          </ListArea>
        </div>
      </Columns>
    </FilterProvider>
  );
}

function NothingFound({ filters, pastTheEnd }: { filters: ProductQuery; pastTheEnd: boolean }) {
  if (pastTheEnd) {
    return (
      <Message
        title="This page is empty"
        action={
          <Button asChild>
            <Link href={routes.products({ ...filters, page: undefined })}>
              Go to the first page
            </Link>
          </Button>
        }
      >
        The list has become shorter. Everything is on the earlier pages.
      </Message>
    );
  }
  if (activeFilters(filters).length > 0) {
    return (
      <Message title="Nothing matches all of these filters" action={<ClearButton />}>
        Remove one of them, or start again with the full list.
      </Message>
    );
  }
  return (
    <Message
      title={filters.query ? `We found nothing for “${filters.query}”` : "Nothing here yet"}
      action={
        <Button asChild>
          <Link href={routes.products()}>See all products</Link>
        </Button>
      }
    >
      {filters.query
        ? "Check the spelling, or try a more general word such as “shirt” or “blue”."
        : "We have no products in this category right now."}
    </Message>
  );
}

export function ProductListSkeleton() {
  return (
    <>
      <Skeleton className="my-2 h-5 w-48 bg-line" />
      <Columns side={<div className="h-[70vh] panel max-lg:hidden" />}>
        <div className="space-y-6 panel">
          <div className="space-y-2">
            <Skeleton className="h-8 w-56" />
            <Skeleton className="h-5 w-40" />
          </div>
          <ProductGridSkeleton count={12} />
        </div>
      </Columns>
    </>
  );
}
