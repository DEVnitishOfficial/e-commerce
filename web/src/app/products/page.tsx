import type { Metadata } from "next";
import { Suspense } from "react";
import { getCategories } from "@/features/catalog/api";
import { activeFilters, findTrail, listTitle, parseFilters } from "@/features/catalog/filters";
import { ProductList, ProductListSkeleton } from "@/features/catalog/product-list";
import { routes } from "@/lib/routes";

export async function generateMetadata({
  searchParams,
}: PageProps<"/products">): Promise<Metadata> {
  const filters = parseFilters(await searchParams);
  // A missing title must not break a page that can still show its products.
  const trail = findTrail(await getCategories().catch(() => []), filters.category);
  const { category, page } = filters;

  return {
    title: listTitle(filters, trail),
    // Search engines get each category once, not every mix of filters.
    alternates: { canonical: routes.products({ category, page }) },
    ...((filters.query || activeFilters(filters).length > 0) && {
      robots: { index: false, follow: true },
    }),
  };
}

export default function ProductsPage({ searchParams }: PageProps<"/products">) {
  return (
    <div className="flex-1 bg-mist pb-8">
      <div className="page-gutter space-y-2 pt-2">
        <Suspense fallback={<ProductListSkeleton />}>
          {searchParams.then((params) => (
            <ProductList filters={parseFilters(params)} />
          ))}
        </Suspense>
      </div>
    </div>
  );
}
