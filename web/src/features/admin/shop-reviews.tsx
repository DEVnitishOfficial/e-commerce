"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { ItemPhoto } from "@/features/bag/item-photo";
import { refreshProduct } from "@/features/reviews/actions";
import type { Review } from "@/features/reviews/review";
import { StarRow } from "@/features/reviews/star-row";
import { ApiError } from "@/lib/api/client";
import { sessionApi } from "@/lib/api/session";
import { formatDateTime } from "@/lib/format";
import { routes } from "@/lib/routes";
import { wholeNumber } from "@/lib/whole-number";
import { AdminResults } from "./admin-list";
import { useShopList } from "./use-shop-list";

type ShopReview = Review & {
  /** Null when the account no longer exists. */
  customer: { _id: string; firstName: string; lastName: string; email: string } | null;
  product: { _id: string; title: string; imageUrl: string } | null;
};

const shopReviews = "shop-reviews";

function useRemoveReview() {
  const queries = useQueryClient();
  return useMutation({
    mutationFn: async ({ _id, product }: ShopReview) => {
      try {
        await sessionApi(`/api/reviews/${_id}`, { method: "DELETE" });
      } catch (error) {
        // The customer or a colleague was faster. It is gone, which is what was wanted.
        if (!(error instanceof ApiError && error.status === 404)) throw error;
      }
      // Without this, the product's page still shows the text for a minute.
      const isInShop =
        !product ||
        (await refreshProduct(product._id)
          .then(() => true)
          .catch(() => false));
      void queries.invalidateQueries({ queryKey: ["reviews", product?._id] });
      void queries.invalidateQueries({ queryKey: ["own-review"] });
      // The row has to be gone before the question closes, or the focus would return to its button.
      await queries.invalidateQueries({ queryKey: [shopReviews] });
      return isInShop;
    },
  });
}

/** What customers wrote about all products, newest first, so abusive texts can be removed. */
export function ShopReviews() {
  const params = useSearchParams();
  const asked = params.get("product") ?? "";
  const product = /^[0-9a-f]{24}$/i.test(asked) ? asked : "";
  const page = wholeNumber(params.get("page"), 1, 100_000) ?? 1;
  const list = useShopList<ShopReview>(shopReviews, "/api/admin/reviews", {
    choice: { productId: product || undefined },
    page,
  });
  const heading = useRef<HTMLHeadingElement>(null);
  const remove = useRemoveReview();
  const [note, setNote] = useState("");

  // Next.js keeps this page in memory after leaving it. An old message must not stay in it.
  useEffect(() => () => setNote(""), []);

  const title = !list.isOtherList && list.data?.content[0]?.product?.title;
  const showAll = (
    <Button asChild variant="secondary">
      <Link href={routes.adminReviews()}>Show all reviews</Link>
    </Button>
  );
  return (
    <div className="panel">
      <h1 ref={heading} tabIndex={-1} className="type-h2 outline-none">
        Reviews
      </h1>
      <div className="mt-1 mb-5 flex flex-wrap items-center justify-between gap-4">
        <p className="max-w-prose text-ink-soft">
          {product
            ? `Only reviews of ${title || "one product"}.`
            : "Remove a text when it is abusive or shows private details. A bad opinion is allowed to stay."}
        </p>
        {product && showAll}
      </div>
      <p role="status" className="type-small font-semibold text-leaf not-empty:mb-4">
        {note}
      </p>
      <AdminResults
        list={list}
        things="reviews"
        page={page}
        href={(next) => routes.adminReviews({ product, page: next })}
        nothing={product ? "Nobody has written about this product" : "No written reviews yet"}
        row={(review) => (
          <ReviewRow
            key={review._id}
            review={review}
            onRemove={async () => {
              setNote("");
              const isInShop = await remove.mutateAsync(review);
              setNote(
                isInShop
                  ? "The text is removed. The stars still count."
                  : "The text is removed. The product's page may still show it for a minute.",
              );
              heading.current?.focus();
            }}
          />
        )}
      />
    </div>
  );
}

type ReviewRowProps = { review: ShopReview; onRemove: () => Promise<void> };

const ReviewRow = ({ review, onRemove }: ReviewRowProps) => (
  <li className="flex gap-4 px-2 py-4">
    <ItemPhoto src={review.product?.imageUrl} className="w-12 self-start sm:w-16" />
    <div className="min-w-0 flex-1">
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-2">
        <div className="min-w-0">
          {review.product ? (
            <Link
              href={routes.adminProduct(review.product._id)}
              className="font-semibold wrap-anywhere underline-offset-4 hover:underline"
            >
              {review.product.title}
            </Link>
          ) : (
            <p className="text-ink-soft">This product no longer exists.</p>
          )}
          <div className="mt-1 flex flex-wrap items-center gap-x-3 type-small text-ink-soft">
            {review.rating && <StarRow rating={review.rating} />}
            <span className="wrap-anywhere">
              {review.customer
                ? `${review.customer.firstName} ${review.customer.lastName}, ${review.customer.email}`
                : "Deleted account"}
            </span>
            <span>{formatDateTime(review.reviewedAt)}</span>
          </div>
        </div>
        <ConfirmDialog
          trigger={
            <Button variant="secondary" size="sm">
              Remove text
              <span className="sr-only"> of {review.name}</span>
            </Button>
          }
          title="Remove this text?"
          confirmLabel="Remove text"
          cancelLabel="Keep it"
          onConfirm={onRemove}
        >
          Nobody can read it any more, and this cannot be undone. The stars still count, and the
          customer can write a new text.
        </ConfirmDialog>
      </div>
      <p className="mt-2 max-w-prose wrap-anywhere whitespace-pre-line">{review.review}</p>
    </div>
  </li>
);
