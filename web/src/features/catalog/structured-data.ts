import type { Category, Product } from "@/lib/api/types";
import { routes } from "../../lib/routes.ts";
import { site } from "../../lib/site.ts";

const absolute = (path: string) => new URL(path, site.url).href;

/** Product facts for search engines, which can then show the price and stock in their results. */
export function productData(product: Product, trail: Category[]) {
  const steps = [
    { name: "Home", path: routes.home },
    ...trail.map(({ name, path }) => ({ name, path: routes.products({ category: path }) })),
    { name: product.title, path: routes.product(product._id) },
  ];
  const data = [
    {
      "@context": "https://schema.org",
      "@type": "Product",
      name: product.title,
      description: product.description,
      image: [product.imageUrl, ...product.images],
      sku: product._id,
      color: product.color,
      brand: { "@type": "Brand", name: product.brand },
      offers: {
        "@type": "Offer",
        url: absolute(routes.product(product._id)),
        price: product.discountedPrice,
        priceCurrency: site.currency,
        availability: `https://schema.org/${product.quantity > 0 ? "InStock" : "OutOfStock"}`,
      },
      ...(product.ratingCount > 0 && {
        aggregateRating: {
          "@type": "AggregateRating",
          ratingValue: product.averageRating,
          ratingCount: product.ratingCount,
        },
      }),
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: steps.map(({ name, path }, index) => ({
        "@type": "ListItem",
        position: index + 1,
        name,
        item: absolute(path),
      })),
    },
  ];
  // Product text must not be able to close the script tag and add its own code to the page.
  return JSON.stringify(data).replaceAll("<", "\\u003c");
}
