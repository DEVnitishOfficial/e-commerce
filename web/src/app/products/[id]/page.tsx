import type { Metadata } from "next";
import { Suspense } from "react";
import { getProduct } from "@/features/catalog/api";
import { ProductDetails, ProductDetailsSkeleton } from "@/features/catalog/product-details";
import { routes } from "@/lib/routes";

type Props = PageProps<"/products/[id]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const product = await getProduct(id).catch(() => null);
  if (!product) return { title: "Product not found", robots: { index: false } };

  const { title, description, imageUrl } = product;
  return {
    title,
    description,
    alternates: { canonical: routes.product(id) },
    openGraph: { title, description, images: [{ url: imageUrl, alt: title }] },
  };
}

export default function ProductPage({ params }: Props) {
  return (
    <div className="flex-1 bg-mist">
      <Suspense fallback={<ProductDetailsSkeleton />}>
        {params.then(({ id }) => (
          <ProductDetails id={id} />
        ))}
      </Suspense>
    </div>
  );
}
