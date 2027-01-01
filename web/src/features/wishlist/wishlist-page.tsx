"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Message } from "@/components/ui/message";
import { Pagination } from "@/components/ui/pagination";
import { Skeleton } from "@/components/ui/skeleton";
import { SmartImage } from "@/components/ui/smart-image";
import { ProductCard, ProductCardSkeleton } from "@/features/catalog/product-card";
import type { WishlistItem } from "@/lib/api/types";
import { cn } from "@/lib/cn";
import { formatPrice } from "@/lib/format";
import { routes } from "@/lib/routes";
import { wholeNumber } from "@/lib/whole-number";
import { HeartButton } from "./heart-button";
import { MoveToBag } from "./move-to-bag";
import { useWishlistPage } from "./use-wishlist";

const grid = "grid grid-cols-2 gap-x-3 gap-y-7 sm:grid-cols-3 lg:gap-x-4 xl:grid-cols-4";

/** Everything the customer saved, the last one first. */
export function WishlistPage() {
  const page = wholeNumber(useSearchParams().get("page"), 1, 100_000) ?? 1;
  const { data, isError, isFetching, isPlaceholderData, refetch } = useWishlistPage(page);

  return (
    <>
      <h1 className="mb-5 type-h2">My wishlist</h1>
      {data ? (
        <div
          aria-busy={isPlaceholderData}
          className={cn("transition-opacity", isPlaceholderData && "opacity-50 delay-150")}
        >
          {data.content.length ? (
            <ul className={grid}>
              {data.content.map((item) => (
                <li key={item.product._id} className="flex flex-col">
                  <SavedProduct item={item} />
                </li>
              ))}
            </ul>
          ) : (
            <NothingSaved isPastEnd={data.totalItems > 0 && page > 1} />
          )}
          <div className="mt-8 empty:hidden">
            <Pagination current={page} total={data.totalPages} href={routes.wishlist} />
          </div>
        </div>
      ) : isError ? (
        <Message
          title="We could not load your wishlist"
          action={
            <Button loading={isFetching} onClick={() => void refetch()}>
              Try again
            </Button>
          }
        >
          Everything you saved is safe. Check your connection and try again.
        </Message>
      ) : (
        <WishlistSkeleton />
      )}
    </>
  );
}

function SavedProduct({ item: { product, isOnSale, previousPrice } }: { item: WishlistItem }) {
  if (!isOnSale) {
    // Its page does not exist any more, so there is no link.
    return (
      <article className="relative">
        <div className="relative aspect-4/5 overflow-hidden rounded-md bg-mist">
          <SmartImage
            src={product.imageUrl}
            alt=""
            sizes="(min-width: 1024px) 23vw, (min-width: 640px) 31vw, 46vw"
            className="opacity-45"
          />
          <Badge className="absolute top-3 left-3 bg-white">No longer sold</Badge>
        </div>
        <h2 className="mt-3 line-clamp-2 leading-snug font-medium text-ink-soft">
          {product.title}
        </h2>
        <HeartButton productId={product._id} title={product.title} />
      </article>
    );
  }
  return (
    <>
      <ProductCard product={product} heading="h2" />
      {previousPrice !== null && (
        <p className="mt-2">
          <Badge tone="success">
            {formatPrice(previousPrice - product.discountedPrice)} cheaper than when you saved it
          </Badge>
        </p>
      )}
      <div className="mt-auto">
        <MoveToBag product={product} />
      </div>
    </>
  );
}

const NothingSaved = ({ isPastEnd }: { isPastEnd: boolean }) =>
  isPastEnd ? (
    <Message
      title="There is nothing on this page"
      action={
        <Button asChild variant="secondary">
          <Link href={routes.wishlist()}>Go to the first page</Link>
        </Button>
      }
    />
  ) : (
    <Message
      title="Your wishlist is empty"
      action={
        <Button asChild>
          <Link href={routes.products()}>Start shopping</Link>
        </Button>
      }
    >
      Press the heart on anything you like. It waits for you here, and we tell you when it gets
      cheaper.
    </Message>
  );

const WishlistSkeleton = () => (
  <div role="status" className={grid}>
    <span className="sr-only">Loading your wishlist</span>
    {[1, 2, 3, 4].map((key) => (
      <ProductCardSkeleton key={key} />
    ))}
  </div>
);

export const WishlistPageSkeleton = () => (
  <>
    <Skeleton className="mb-5 h-8 w-44" />
    <WishlistSkeleton />
  </>
);
