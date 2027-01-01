import { Rail } from "@/components/ui/rail";
import type { Product } from "@/lib/api/types";
import { ProductCard, ProductCardSkeleton } from "./product-card";

const item = "w-[42vw] shrink-0 snap-start sm:w-52 lg:w-56";

/** Products in one row that scrolls sideways. */
export function ProductRail({ label, products }: { label: string; products: Product[] }) {
  return (
    <Rail label={label}>
      {products.map((product) => (
        <li key={product._id} className={item}>
          <ProductCard product={product} />
        </li>
      ))}
    </Rail>
  );
}

export function ProductRailSkeleton() {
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
