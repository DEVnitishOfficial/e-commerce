"use client";

import { ChevronLeft } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { FormAlert } from "@/components/ui/form-alert";
import { Message } from "@/components/ui/message";
import { countText } from "@/features/reviews/review";
import { ApiError, errorMessage } from "@/lib/api/client";
import type { ShopProduct } from "@/lib/api/types";
import { routes } from "@/lib/routes";
import { AdminSkeleton } from "./admin-frame";
import { ProductFields } from "./product-fields";
import { productBadge } from "./shop-product";
import { useProductAction, useShopProduct } from "./use-shop-products";

const BackLink = () => (
  <Link
    href={routes.adminProducts()}
    className="mb-2 -ml-1 inline-flex min-h-11 items-center gap-1 type-small font-medium underline-offset-4 hover:underline"
  >
    <ChevronLeft aria-hidden className="size-4" />
    All products
  </Link>
);

export function NewProduct() {
  const router = useRouter();
  return (
    <div className="space-y-3 lg:space-y-4">
      <div className="panel">
        <BackLink />
        <h1 className="type-h2">Add a product</h1>
        <p className="mt-1 text-ink-soft">Customers can buy it as soon as it is saved.</p>
      </div>
      <ProductFields onSaved={({ _id }) => router.push(routes.adminProduct(_id))} />
    </div>
  );
}

export function EditProduct({ id }: { id: string }) {
  const { data: product, isError, error, isFetching, refetch } = useShopProduct(id);

  if (product) {
    return (
      <div className="space-y-3 lg:space-y-4">
        <Header product={product} />
        <ProductFields
          product={product}
          reload={async () => {
            const { data, isError } = await refetch();
            return isError ? undefined : data;
          }}
        />
      </div>
    );
  }
  if (!isError) return <AdminSkeleton />;
  return (
    <div className="panel">
      <BackLink />
      {error instanceof ApiError && [400, 404].includes(error.status) ? (
        <Message heading="h1" title="We could not find this product">
          Check the address, or look for the product in the list.
        </Message>
      ) : (
        <Message
          heading="h1"
          title="We could not load this product"
          action={
            <Button loading={isFetching} onClick={() => void refetch()}>
              Try again
            </Button>
          }
        >
          Check your connection and try again.
        </Message>
      )}
    </div>
  );
}

function Header({ product }: { product: ShopProduct }) {
  const { label, tone } = productBadge(product);
  const act = useProductAction();
  const [note, setNote] = useState("");
  const isHidden = product.hiddenAt !== null;

  // Next.js keeps this page in memory after leaving it. An old message must not stay in it.
  useEffect(() => () => setNote(""), []);

  // This can be undone with the same button, so it does not ask first.
  const toggle = () => {
    setNote("");
    act.mutate(
      { name: isHidden ? "restore" : "hide", id: product._id },
      {
        onSuccess: ({ isInShop }) => {
          const done = isHidden
            ? "Customers can buy this product again."
            : "Customers cannot find or buy this product any more. Their old orders still show it.";
          setNote(isInShop ? done : `${done} The shop's pages follow in a few minutes.`);
        },
      },
    );
  };

  return (
    <div className="panel">
      <BackLink />
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <h1 className="type-h2 wrap-anywhere">{product.title}</h1>
            <Badge tone={tone}>{label}</Badge>
          </div>
          <div className="mt-1 flex flex-wrap gap-x-6">
            {!isHidden && (
              <Link
                href={routes.product(product._id)}
                className="inline-flex min-h-11 items-center"
              >
                <span className="link-stitch">See it in the shop</span>
              </Link>
            )}
            <Link
              href={routes.adminReviews({ product: product._id })}
              className="inline-flex min-h-11 items-center"
            >
              <span className="link-stitch">
                Written reviews
                {product.ratingCount > 0 && ` (${countText(product.ratingCount, "rating")})`}
              </span>
            </Link>
          </div>
        </div>
        <Button variant="secondary" loading={act.isPending} onClick={toggle}>
          {isHidden ? "Put back on sale" : "Hide from the shop"}
        </Button>
      </div>
      <p role="status" className="type-small font-semibold text-leaf not-empty:mt-3">
        {note}
      </p>
      <div className="not-empty:has-[p]:mt-3">
        <FormAlert>{act.isError && errorMessage(act.error)}</FormAlert>
      </div>
    </div>
  );
}
