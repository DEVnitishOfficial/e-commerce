import type { Product } from "@/lib/api/types";
import { ProductCard, ProductCardSkeleton } from "./product-card";

const grid = "grid grid-cols-2 gap-x-3 gap-y-7 sm:grid-cols-3 lg:gap-x-4 lg:gap-y-8 xl:grid-cols-4";

/** The products of a list page, straight under its main heading. */
export function ProductGrid({ products }: { products: Product[] }) {
  return (
    <ul className={grid}>
      {products.map((product, index) => (
        <li key={product._id}>
          <ProductCard product={product} preload={index < 4} heading="h2" />
        </li>
      ))}
    </ul>
  );
}

export function ProductGridSkeleton({ count }: { count: number }) {
  return (
    <div role="status" className={grid}>
      <span className="sr-only">Loading products</span>
      {Array.from({ length: count }, (_, index) => (
        <ProductCardSkeleton key={index} />
      ))}
    </div>
  );
}
