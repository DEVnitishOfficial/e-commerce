import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { Message } from "@/components/ui/message";
import { Rail } from "@/components/ui/rail";
import { getProducts, type ProductFilters } from "@/features/catalog/api";
import { ProductCard, ProductCardSkeleton } from "@/features/catalog/product-card";

type ProductRowProps = {
  title: string;
  href: string;
  filters: ProductFilters;
};

const COUNT = 12;
const item = "w-[42vw] shrink-0 snap-start sm:w-52 lg:w-56";

export function ProductRow({ title, href, filters }: ProductRowProps) {
  return (
    <section className="panel">
      <div className="mb-4 flex items-baseline justify-between gap-4">
        <h2 className="type-h2">{title}</h2>
        <Link href={href} className="shrink-0 type-small link-stitch">
          See all <span className="sr-only">{title}</span>
        </Link>
      </div>
      <Suspense fallback={<Loading />}>
        <Products title={title} filters={{ ...filters, stock: "in_stock", pageSize: COUNT }} />
      </Suspense>
    </section>
  );
}

function Loading() {
  return (
    <div role="status" className="flex gap-3 overflow-hidden lg:gap-4">
      <span className="sr-only">Loading products</span>
      {Array.from({ length: 7 }, (_, index) => (
        <div key={index} className={item}>
          <ProductCardSkeleton />
        </div>
      ))}
    </div>
  );
}

async function Products({ title, filters }: { title: string; filters: ProductFilters }) {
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
  if (products.length === 0) {
    return <Message title="Nothing here yet">New pieces are on the way.</Message>;
  }
  return (
    <Rail label={title}>
      {products.map((product) => (
        <li key={product._id} className={item}>
          <ProductCard product={product} />
        </li>
      ))}
    </Rail>
  );
}
