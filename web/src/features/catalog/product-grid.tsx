import { ProductCard, ProductCardSkeleton } from "./product-card";
import type { Product } from "./types";

const grid =
  "grid grid-cols-2 gap-x-4 gap-y-9 sm:grid-cols-3 lg:grid-cols-4 lg:gap-x-6 lg:gap-y-12";

export function ProductGrid({ products }: { products: Product[] }) {
  return (
    <ul className={grid}>
      {products.map((product) => (
        <li key={product._id}>
          <ProductCard product={product} />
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
