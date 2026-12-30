import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { Message } from "@/components/ui/message";
import { getProducts } from "@/features/catalog/api";
import { ProductRail, ProductRailSkeleton } from "@/features/catalog/product-rail";
import type { ProductQuery } from "@/lib/routes";

type ProductRowProps = {
  title: string;
  href: string;
  filters: ProductQuery;
};

const COUNT = 12;

export function ProductRow({ title, href, filters }: ProductRowProps) {
  return (
    <section className="panel">
      <div className="mb-4 flex items-baseline justify-between gap-4">
        <h2 className="type-h2">{title}</h2>
        <Link href={href} className="shrink-0 type-small link-stitch">
          See all <span className="sr-only">{title}</span>
        </Link>
      </div>
      <Suspense fallback={<ProductRailSkeleton />}>
        <Products title={title} filters={{ ...filters, stock: "in_stock" }} />
      </Suspense>
    </section>
  );
}

async function Products({ title, filters }: { title: string; filters: ProductQuery }) {
  // Wait for a visitor, so building the site does not need a running API.
  await connection();

  const products = await getProducts(filters, COUNT).then(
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
  if (products.length === 0) {
    return <Message title="Nothing here yet">New pieces are on the way.</Message>;
  }
  return <ProductRail label={title} products={products} />;
}
