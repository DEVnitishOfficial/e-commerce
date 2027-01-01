import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Price } from "@/components/ui/price";
import { Rating } from "@/components/ui/rating";
import { Skeleton } from "@/components/ui/skeleton";
import { SmartImage } from "@/components/ui/smart-image";
import { HeartButton } from "@/features/wishlist/heart-button";
import type { Product } from "@/lib/api/types";
import { routes } from "@/lib/routes";
import { LOW_STOCK } from "@/lib/stock";

function CardBadge({ product }: { product: Product }) {
  if (product.quantity === 0) return <Badge className="bg-white">Sold out</Badge>;
  if (product.quantity <= LOW_STOCK)
    return <Badge className="bg-white">Only {product.quantity} left</Badge>;
  return null;
}

type ProductCardProps = {
  product: Product;
  /** For the first photos on a page: loads them at once instead of when they come into view. */
  preload?: boolean;
  /** One level below the section that the card is in. */
  heading?: "h2" | "h3";
};

export function ProductCard({ product, preload, heading: Heading = "h3" }: ProductCardProps) {
  return (
    <article className="group relative">
      <div className="relative aspect-4/5 overflow-hidden rounded-md bg-mist">
        <SmartImage
          src={product.imageUrl}
          alt=""
          preload={preload}
          sizes="(min-width: 1440px) 320px, (min-width: 1024px) 23vw, (min-width: 640px) 31vw, 46vw"
          className="transition-transform duration-500 ease-out group-hover:scale-[1.03]"
        />
        <div className="absolute top-3 left-3">
          <CardBadge product={product} />
        </div>
      </div>
      <Heading className="mt-3 line-clamp-2 leading-snug font-medium">
        {/* The link covers the whole card, but is read out as the product's name only. */}
        <Link
          href={routes.product(product._id)}
          className="decoration-1 underline-offset-4 group-hover:underline after:absolute after:inset-0 after:rounded-md"
        >
          {product.title}
        </Link>
      </Heading>
      <Rating average={product.averageRating} count={product.ratingCount} />
      <Price
        price={product.price}
        discountedPrice={product.discountedPrice}
        discountPercent={product.discountPercent}
        className="mt-1"
      />
      <p className="mt-0.5 type-caption text-ink-soft">Free delivery</p>
      <HeartButton productId={product._id} title={product.title} />
    </article>
  );
}

export function ProductCardSkeleton() {
  return (
    <div>
      <Skeleton className="aspect-4/5 rounded-md" />
      <Skeleton className="mt-3 h-5 w-4/5" />
      <Skeleton className="mt-2 h-5 w-1/3" />
    </div>
  );
}
