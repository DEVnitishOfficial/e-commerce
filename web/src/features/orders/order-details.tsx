"use client";

import { ChevronLeft, ExternalLink } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Message } from "@/components/ui/message";
import { Skeleton } from "@/components/ui/skeleton";
import { AddressText } from "@/features/addresses/address-text";
import { ItemLine } from "@/features/bag/item-line";
import { TotalLines } from "@/features/bag/summary";
import { ApiError } from "@/lib/api/client";
import { formatDate, formatPrice } from "@/lib/format";
import { routes } from "@/lib/routes";
import { CancelOrder } from "./cancel-order";
import type { Order } from "./order";
import { cannotCancelText, progressText, statusBadge, timeline } from "./progress";
import { Timeline } from "./timeline";
import { useOrder } from "./use-order";

/** One order: where it is, what is in it, and cancelling while that is possible. */
export function OrderDetails({ id }: { id: string }) {
  const { data: order, isError, error, isFetching, refetch } = useOrder(id);

  return (
    <>
      <Link
        href={routes.orders()}
        className="mb-2 -ml-1 inline-flex min-h-11 items-center gap-1 type-small font-medium underline-offset-4 hover:underline"
      >
        <ChevronLeft aria-hidden className="size-4" />
        My orders
      </Link>
      {order ? (
        <Details order={order} />
      ) : isError ? (
        error instanceof ApiError && [400, 404].includes(error.status) ? (
          <Message heading="h1" title="We could not find this order">
            It may belong to another account.
          </Message>
        ) : (
          <Message
            heading="h1"
            title="We could not load this order"
            action={
              <Button loading={isFetching} onClick={() => void refetch()}>
                Try again
              </Button>
            }
          >
            Your order is safe. Check your connection and try again.
          </Message>
        )
      ) : (
        <OrderSkeleton />
      )}
    </>
  );
}

function Details({ order }: { order: Order }) {
  const [problem, setProblem] = useState("");
  const heading = useRef<HTMLHeadingElement>(null);
  const isAsking = useRef(false);
  const { label, tone } = statusBadge(order.status);

  // The order can move on while the question is open, which takes the question away.
  useEffect(() => {
    if (order.canCancel || !isAsking.current) return;
    isAsking.current = false;
    setProblem(cannotCancelText(order.status));
    heading.current?.focus();
  }, [order.canCancel, order.status]);

  // Next.js keeps this page in memory after leaving it. An old message must not stay in it.
  useEffect(() => () => setProblem(""), []);

  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 ref={heading} tabIndex={-1} className="type-h2 outline-none">
            Order {order.orderNumber}
          </h1>
          <p className="mt-1 text-ink-soft">Placed on {formatDate(order.createdAt)}</p>
        </div>
        {order.canCancel && (
          <CancelOrder
            order={order}
            onDone={(text = "") => {
              setProblem(text);
              heading.current?.focus();
            }}
            onOpenChange={(open) => {
              isAsking.current = open;
            }}
          />
        )}
      </div>
      <p
        role="alert"
        className="font-medium text-madder not-empty:mt-4 not-empty:rounded-sm not-empty:bg-madder-wash not-empty:px-4 not-empty:py-3"
      >
        {problem}
      </p>

      <div className="mt-5 grid gap-x-10 border-t border-line md:grid-cols-2">
        <Section id="progress" title="Delivery">
          <div role="status" className="mb-5 flex flex-wrap items-center gap-x-3 gap-y-1.5">
            <Badge tone={tone}>{label}</Badge>
            <p className="font-semibold">{progressText(order)}</p>
          </div>
          <Timeline steps={timeline(order)} />
          {order.cancellation?.reason && (
            <p className="text-ink-soft">Reason: {order.cancellation.reason}</p>
          )}
        </Section>
        <div className="max-md:border-t max-md:border-line">
          {order.shipment && <Shipment shipment={order.shipment} />}
          <Section id="address" title="Delivery address" divided={Boolean(order.shipment)}>
            <AddressText address={order.shippingAddress} />
          </Section>
        </div>
      </div>

      <div className="grid gap-x-10 border-t border-line md:grid-cols-2">
        <Section id="items" title="Your items">
          <ul className="-mt-2 divide-y divide-line">
            {order.items.map((item) => (
              <li key={item._id} className="py-4 last:pb-0">
                <ItemLine
                  {...item}
                  href={routes.product(item.product)}
                  total={item.unitDiscountedPrice * item.quantity}
                />
                {order.status === "DELIVERED" && (
                  <Link
                    href={routes.reviews(item.product)}
                    className="ml-20 inline-flex min-h-11 items-center link-stitch"
                  >
                    Rate and review<span className="sr-only"> {item.title}</span>
                  </Link>
                )}
              </li>
            ))}
          </ul>
        </Section>
        <Section id="payment" title="Payment" className="max-md:border-t max-md:border-line">
          <TotalLines totals={order} />
          <p className="mt-3 text-ink-soft">{paymentText(order)}</p>
        </Section>
      </div>
    </>
  );
}

type SectionProps = {
  id: string;
  title: string;
  children: ReactNode;
  divided?: boolean;
  className?: string;
};

const Section = ({ id, title, children, divided, className = "" }: SectionProps) => (
  <section
    aria-labelledby={id}
    className={`py-5 ${divided ? "border-t border-line" : ""} ${className}`}
  >
    <h2 id={id} className="mb-4 type-h3">
      {title}
    </h2>
    {children}
  </section>
);

const Shipment = ({ shipment }: { shipment: NonNullable<Order["shipment"]> }) => (
  <Section id="courier" title="Courier">
    <p className="font-semibold">{shipment.courier}</p>
    <p>
      Tracking number: <span className="wrap-anywhere select-all">{shipment.trackingNumber}</span>
    </p>
    {shipment.trackingUrl && (
      <a
        href={shipment.trackingUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="mt-1 inline-flex min-h-11 items-center gap-1.5 link-stitch"
      >
        Track with the courier
        <ExternalLink aria-hidden className="size-4" />
        <span className="sr-only">(opens in a new tab)</span>
      </a>
    )}
  </Section>
);

const paymentText = ({ paymentStatus, totalDiscountedPrice }: Order) =>
  ({
    PENDING: `Cash on delivery. Please have ${formatPrice(totalDiscountedPrice)} ready for the courier.`,
    PAID: "Paid in cash on delivery.",
    CANCELLED: "Nothing to pay. The order was cancelled.",
  })[paymentStatus];

export const OrderSkeleton = () => (
  <div role="status" className="space-y-5">
    <span className="sr-only">Loading your order</span>
    <Skeleton className="h-8 w-56 max-w-full" />
    <Skeleton className="h-5 w-44" />
    <div className="grid gap-6 md:grid-cols-2">
      <Skeleton className="h-80" />
      <Skeleton className="h-40" />
    </div>
    <Skeleton className="h-32" />
  </div>
);
