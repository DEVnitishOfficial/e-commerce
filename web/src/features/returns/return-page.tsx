"use client";

import { ChevronLeft } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Message } from "@/components/ui/message";
import { Skeleton } from "@/components/ui/skeleton";
import { useOrder } from "@/features/orders/use-order";
import { ApiError } from "@/lib/api/client";
import { formatDate } from "@/lib/format";
import { routes } from "@/lib/routes";
import { ReturnFields } from "./return-form";
import { useReturnOptions } from "./use-returns";

/** Asking for the money back or for a replacement, for some or all items of an order. */
export function ReturnPage({ id }: { id: string }) {
  const router = useRouter();
  const order = useOrder(id);
  const options = useReturnOptions(id);
  const [isLeaving, setLeaving] = useState(false);

  // Next.js keeps this page in memory after leaving it. It must be usable when the customer comes back.
  useEffect(() => () => setLeaving(false), []);

  const items = order.data?.items.filter(({ returnable }) => returnable > 0) ?? [];
  const error = order.error ?? options.error;
  return (
    <>
      <Link
        href={routes.order(id)}
        className="mb-2 -ml-1 inline-flex min-h-11 items-center gap-1 type-small font-medium underline-offset-4 hover:underline"
      >
        <ChevronLeft aria-hidden className="size-4" />
        {order.data ? `Order ${order.data.orderNumber}` : "Your order"}
      </Link>
      {order.data && options.data && !isLeaving ? (
        items.length ? (
          <>
            <h1 className="type-h2">Return or replace items</h1>
            {order.data.returnUntil && (
              <p className="mt-1 text-ink-soft">
                Possible until {formatDate(order.data.returnUntil)}. We pick the items up for free.
              </p>
            )}
            <ReturnFields
              // When something was returned in another tab, the form starts again with what is left.
              key={items.map(({ _id, returnable }) => `${_id}:${returnable}`).join()}
              order={order.data}
              items={items}
              options={options.data}
              onDone={() => {
                setLeaving(true);
                router.push(routes.order(id));
              }}
            />
          </>
        ) : (
          <Message
            heading="h1"
            title="Nothing can be returned here"
            action={
              <Button asChild variant="secondary">
                <Link href={routes.order(id)}>Back to the order</Link>
              </Button>
            }
          >
            {order.data.status !== "DELIVERED"
              ? "Items can be returned after they were delivered."
              : order.data.items.every(({ quantity, inReturn }) => quantity === inReturn)
                ? "Every item of this order is already part of a return."
                : "The time to return these items is over."}
          </Message>
        )
      ) : error && !isLeaving ? (
        error instanceof ApiError && [400, 404].includes(error.status) ? (
          <Message heading="h1" title="We could not find this order">
            It may belong to another account.
          </Message>
        ) : (
          <Message
            heading="h1"
            title="We could not load this page"
            action={
              <Button
                loading={order.isFetching || options.isFetching}
                onClick={() => {
                  void order.refetch();
                  void options.refetch();
                }}
              >
                Try again
              </Button>
            }
          >
            Check your connection and try again.
          </Message>
        )
      ) : (
        <ReturnSkeleton />
      )}
    </>
  );
}

export const ReturnSkeleton = () => (
  <div role="status" className="space-y-5">
    <span className="sr-only">Loading</span>
    <Skeleton className="h-8 w-72 max-w-full" />
    <Skeleton className="h-28" />
    <Skeleton className="h-12 max-w-lg" />
    <Skeleton className="h-36" />
  </div>
);
