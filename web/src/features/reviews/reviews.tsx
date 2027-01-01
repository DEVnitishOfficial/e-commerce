"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Message } from "@/components/ui/message";
import { Skeleton } from "@/components/ui/skeleton";
import type { Page, RatingSummary, Review, Stars } from "@/lib/api/types";
import { cn } from "@/lib/cn";
import { formatDate } from "@/lib/format";
import { OwnReview } from "./own-review";
import { countText, joinPages, starChoices } from "./review";
import { StarRow } from "./star-row";
import { useReviews } from "./use-reviews";

type ReviewsProps = { productId: string; summary: RatingSummary; firstPage: Page<Review> };

/** The average, how many gave each number of stars, and what customers wrote. */
export function Reviews({ productId, summary, firstPage }: ReviewsProps) {
  const [stars, setStars] = useState<Stars>();
  const written = useRef<HTMLDivElement>(null);

  const isEmpty = !summary.ratingCount && !firstPage.totalItems;

  // The first review turns the empty section into the full one. "OwnReview" stays at the same place in
  // the tree, so it keeps its message and the focus.
  return (
    <div className={cn(!isEmpty && "grid gap-x-12 gap-y-6 lg:grid-cols-[19rem_minmax(0,1fr)]")}>
      {!isEmpty && <Summary summary={summary} stars={stars} onChange={setStars} />}
      <div className="min-w-0 space-y-5">
        {isEmpty && (
          <p>There are no reviews yet. Only customers who received this product can write one.</p>
        )}
        <OwnReview productId={productId} />
        {!isEmpty && (
          <div
            ref={written}
            role="group"
            aria-label="Written reviews"
            tabIndex={-1}
            className="outline-none"
          >
            <ReviewList
              key={stars ?? "all"}
              productId={productId}
              stars={stars}
              onShowAll={() => {
                setStars(undefined);
                // The button disappears, so the focus goes to the list it belongs to.
                written.current?.focus();
              }}
              firstPage={firstPage}
            />
          </div>
        )}
      </div>
    </div>
  );
}

type SummaryProps = {
  summary: RatingSummary;
  stars: Stars | undefined;
  onChange: (stars: Stars | undefined) => void;
};

const Summary = ({ summary, stars, onChange }: SummaryProps) => (
  <div className="max-w-md">
    <div className="flex items-center gap-3">
      <p aria-hidden className="type-h1 tabular-nums">
        {summary.averageRating.toFixed(1)}
      </p>
      <div>
        <StarRow rating={summary.averageRating} />
        <p className="type-small text-ink-soft">{countText(summary.ratingCount, "rating")}</p>
      </div>
    </div>
    <ul aria-label="Show reviews by stars" className="mt-3">
      {starChoices.map((choice) => {
        const count = summary.breakdown[choice];
        return (
          <li key={choice}>
            <button
              type="button"
              aria-pressed={stars === choice}
              disabled={!count}
              onClick={() => onChange(stars === choice ? undefined : choice)}
              className={cn(
                "-mx-2 grid h-11 w-[calc(100%+1rem)] grid-cols-[3.75rem_1fr_2.5rem] items-center gap-3 rounded-sm px-2 text-left type-small tabular-nums transition-colors enabled:hover:bg-mist disabled:text-ink-soft",
                stars === choice && "bg-indigo-wash font-semibold",
              )}
            >
              <span>{countText(choice, "star")}</span>
              <span className="h-2 overflow-hidden rounded-sm bg-line">
                <span
                  className="block h-full bg-marigold"
                  style={{ width: `${(count / (summary.ratingCount || 1)) * 100}%` }}
                />
              </span>
              <span className="text-right">
                {count}
                <span className="sr-only"> {count === 1 ? "rating" : "ratings"}</span>
              </span>
            </button>
          </li>
        );
      })}
    </ul>
    <p className="mt-3 type-small text-ink-soft">
      Only customers who received this product can rate it.
    </p>
  </div>
);

type ReviewListProps = {
  productId: string;
  stars: Stars | undefined;
  onShowAll: () => void;
  firstPage: Page<Review>;
};

function ReviewList({ productId, stars, onShowAll, firstPage }: ReviewListProps) {
  const { data, isError, isFetching, isFetchingNextPage, hasNextPage, fetchNextPage, refetch } =
    useReviews(productId, stars, firstPage);
  const list = useRef<HTMLUListElement>(null);
  const firstNew = useRef<number>(undefined);
  const reviews = data && joinPages(data.pages);
  const length = reviews?.length ?? 0;

  // "Show more" can disappear, so the focus goes on to the first review that it added.
  useEffect(() => {
    if (firstNew.current === undefined || length <= firstNew.current) return;
    const item = list.current?.children[firstNew.current];
    firstNew.current = undefined;
    if (item instanceof HTMLElement) item.focus();
  }, [length]);

  if (!data || !reviews) {
    return isError ? (
      <Message
        title="We could not load the reviews"
        action={
          <Button loading={isFetching} onClick={() => void refetch()}>
            Try again
          </Button>
        }
      >
        Check your connection and try again.
      </Message>
    ) : (
      <div role="status" className="space-y-4">
        <span className="sr-only">Loading reviews</span>
        <Skeleton className="h-24" />
        <Skeleton className="h-24" />
      </div>
    );
  }

  const total = data.pages.at(-1)?.totalItems ?? 0;
  const which = stars ? ` with ${countText(stars, "star")}` : "";
  return (
    <div>
      <div className="flex min-h-11 flex-wrap items-center gap-x-4">
        <p role="status" className="font-semibold">
          {total ? `${countText(total, "written review")}${which}` : `No written reviews${which}`}
        </p>
        {stars && (
          <button type="button" onClick={onShowAll} className="min-h-11 link-stitch">
            Show all reviews
          </button>
        )}
      </div>
      <ul ref={list} className="divide-y divide-line">
        {reviews.map((review) => (
          <ReviewItem key={review._id} review={review} />
        ))}
      </ul>
      {hasNextPage && (
        <div className="mt-4 flex flex-wrap items-center gap-4">
          <Button
            variant="secondary"
            loading={isFetchingNextPage}
            onClick={() => {
              firstNew.current = length;
              void fetchNextPage();
            }}
          >
            Show more reviews
          </Button>
          <p role="alert" className="type-small font-medium text-madder">
            {isError && !isFetching && "We could not load more. Please try again."}
          </p>
        </div>
      )}
    </div>
  );
}

const ReviewItem = ({ review: { name, rating, review, reviewedAt } }: { review: Review }) => (
  <li tabIndex={-1} className="py-4 outline-none">
    <div className="flex flex-wrap items-center gap-x-3">
      {rating && <StarRow rating={rating} />}
      <p className="font-semibold">{name}</p>
      <p className="type-small text-ink-soft">{formatDate(reviewedAt)}</p>
    </div>
    <p className="mt-1.5 max-w-prose wrap-anywhere whitespace-pre-line">{review}</p>
  </li>
);

export const ReviewsSkeleton = () => (
  <div role="status" className="grid gap-x-12 gap-y-6 lg:grid-cols-[19rem_minmax(0,1fr)]">
    <span className="sr-only">Loading reviews</span>
    <Skeleton className="h-72" />
    <Skeleton className="h-72" />
  </div>
);
