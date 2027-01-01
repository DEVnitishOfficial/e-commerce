import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { HashTarget } from "@/components/ui/hash-target";
import { Price } from "@/components/ui/price";
import { Rating } from "@/components/ui/rating";
import { Skeleton } from "@/components/ui/skeleton";
import { getOffers } from "@/features/coupons/api";
import { ProductOffers } from "@/features/coupons/offers";
import { getReviews } from "@/features/reviews/api";
import { Reviews, ReviewsSkeleton } from "@/features/reviews/reviews";
import type { Product } from "@/lib/api/types";
import { promises } from "@/lib/promises";
import { routes } from "@/lib/routes";
import { sizeLabel } from "@/lib/stock";
import { getCategories, getProduct, getProducts } from "./api";
import { findTrail } from "./filters";
import { Gallery } from "./gallery";
import { ProductRail, ProductRailSkeleton } from "./product-rail";
import { PurchaseBar, PurchaseControls, PurchaseProvider } from "./purchase";
import { productData } from "./structured-data";

const layout = "panel grid gap-6 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:gap-10";

export async function ProductDetails({ id }: { id: string }) {
  const [product, categories, offers] = await Promise.all([
    getProduct(id),
    getCategories(),
    // An extra. The product can be bought without it.
    getOffers().catch(() => []),
  ]);
  if (!product) notFound();

  const trail = findTrail(categories, product.category.path);
  const facts = [
    ["Brand", product.brand],
    ["Colour", product.color],
    ["Type", product.category.name],
    ["Sizes", product.sizes.map(({ name }) => sizeLabel(name)).join(", ")],
  ];

  return (
    <PurchaseProvider product={product}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: productData(product, trail) }}
      />
      <div className="page-gutter space-y-3 pt-2 pb-6 lg:space-y-4">
        <Breadcrumbs
          items={[
            { label: "Home", href: routes.home },
            ...trail.map(({ name, path }) => ({
              label: name,
              href: routes.products({ category: path }),
            })),
            { label: product.title },
          ]}
        />
        <div className={layout}>
          <Gallery title={product.title} photos={[product.imageUrl, ...product.images]} />
          <div className="space-y-6">
            <div>
              <p className="type-small font-semibold text-ink-soft">{product.brand}</p>
              <h1 className="mt-1 type-h2 wrap-anywhere">{product.title}</h1>
              {product.ratingCount > 0 && (
                <a
                  href="#reviews"
                  className="-my-1 inline-flex min-h-11 items-center underline-offset-4 hover:underline"
                >
                  <Rating average={product.averageRating} count={product.ratingCount} />
                </a>
              )}
              <Price
                price={product.price}
                discountedPrice={product.discountedPrice}
                discountPercent={product.discountPercent}
                className="mt-3 text-2xl"
              />
            </div>
            <PurchaseControls />
            <ProductOffers offers={offers} />
            <ul className="grid gap-4 border-y border-line py-5 sm:grid-cols-2">
              {promises.map(({ icon: Icon, title, text }) => (
                <li key={title} className="flex gap-3">
                  <Icon aria-hidden className="mt-0.5 size-5 shrink-0 text-indigo" />
                  <div className="type-small">
                    <p className="font-semibold">{title}</p>
                    <p className="text-ink-soft">{text}</p>
                  </div>
                </li>
              ))}
            </ul>
            <section aria-labelledby="about">
              <h2 id="about" className="type-h3">
                About this product
              </h2>
              <p className="mt-2 max-w-prose wrap-anywhere whitespace-pre-line">
                {product.description}
              </p>
              <dl className="mt-4 grid max-w-md grid-cols-[7rem_1fr] gap-y-2 type-small">
                {facts.map(([label, value]) => (
                  <div key={label} className="contents">
                    <dt className="text-ink-soft">{label}</dt>
                    <dd className="font-medium wrap-anywhere">{value}</dd>
                  </div>
                ))}
              </dl>
            </section>
          </div>
        </div>
        <section id="reviews" aria-labelledby="reviews-title" className="panel">
          <HashTarget id="reviews" />
          <h2 id="reviews-title" className="mb-4 type-h2">
            Ratings and reviews
          </h2>
          <Suspense fallback={<ReviewsSkeleton />}>
            <ProductReviews id={product._id} />
          </Suspense>
        </section>
        <Suspense
          fallback={
            <div className="panel">
              <ProductRailSkeleton />
            </div>
          }
        >
          <SimilarProducts product={product} />
        </Suspense>
      </div>
      <PurchaseBar />
    </PurchaseProvider>
  );
}

async function ProductReviews({ id }: { id: string }) {
  // The product can be bought without its reviews, so the page must work without them.
  const reviews = await getReviews(id).catch(() => null);
  if (!reviews) return <p>We could not load the reviews. Please try again in a minute.</p>;
  return <Reviews productId={id} {...reviews} />;
}

const ENOUGH = 6;

/** The same kind of product first. When there are few, the wider category fills the row. */
async function SimilarProducts({ product }: { product: Product }) {
  const { path } = product.category;
  const load = async (category: string) => {
    // This row is an extra, so the page must work without it.
    const page = await getProducts({ category, stock: "in_stock" }, 13).catch(() => null);
    return (page?.content ?? []).filter(({ _id }) => _id !== product._id);
  };

  let products = await load(path);
  if (products.length < ENOUGH) {
    const wider = await load(path.split("/").slice(0, -1).join("/"));
    const known = new Set(products.map(({ _id }) => _id));
    products = [...products, ...wider.filter(({ _id }) => !known.has(_id))].slice(0, 12);
  }
  if (!products.length) return null;

  return (
    <section className="panel">
      <h2 className="mb-4 type-h2">You may also like</h2>
      <ProductRail label="You may also like" products={products} />
    </section>
  );
}

export function ProductDetailsSkeleton() {
  return (
    <div role="status" className="page-gutter space-y-2 py-2">
      <span className="sr-only">Loading the product</span>
      <Skeleton className="my-2 h-5 w-64 bg-line" />
      <div className={layout}>
        <Skeleton className="aspect-4/5 rounded-md lg:ml-22" />
        <div className="space-y-4">
          <Skeleton className="h-5 w-20" />
          <Skeleton className="h-8 w-4/5" />
          <Skeleton className="h-8 w-40" />
          <Skeleton className="h-11 w-72" />
          <Skeleton className="h-13 w-full max-w-sm" />
        </div>
      </div>
    </div>
  );
}
