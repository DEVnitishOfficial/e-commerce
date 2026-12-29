import { connection } from "next/server";
import Link from "next/link";
import { Suspense } from "react";
import { Message } from "@/components/ui/message";
import { getProducts, type ProductFilters } from "@/features/catalog/api";
import { ProductGrid, ProductGridSkeleton } from "@/features/catalog/product-grid";

type ProductSectionProps = {
  title: string;
  link: { label: string; href: string };
  filters: ProductFilters;
  count: number;
};

export function ProductSection({ title, link, filters, count }: ProductSectionProps) {
  return (
    <section className="page-gutter section-gap">
      <div className="mb-7 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2 lg:mb-9">
        <h2 className="type-h1">{title}</h2>
        <Link href={link.href} className="link-stitch">
          {link.label}
        </Link>
      </div>
      <Suspense fallback={<ProductGridSkeleton count={count} />}>
        <Products filters={{ ...filters, pageSize: count }} />
      </Suspense>
    </section>
  );
}

async function Products({ filters }: { filters: ProductFilters }) {
  // Wait for a visitor, so building the site does not need a running API.
  await connection();

  const products = await getProducts(filters).then(
    (page) => page.content,
    () => null,
  );
  if (!products) {
    return (
      <Message title="These products did not load">
        Refresh the page in a moment to try again.
      </Message>
    );
  }
  if (products.length === 0)
    return <Message title="Nothing here yet">New pieces are on the way.</Message>;
  return <ProductGrid products={products} />;
}
