"use client";

import { ChevronLeft } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { FormAlert } from "@/components/ui/form-alert";
import { Message } from "@/components/ui/message";
import { AddressText } from "@/features/addresses/address-text";
import { ItemLine } from "@/features/bag/item-line";
import { TotalLines } from "@/features/bag/summary";
import { Section, Shipment } from "@/features/orders/order-parts";
import { timeline } from "@/features/orders/progress";
import { Timeline } from "@/features/orders/timeline";
import { ApiError } from "@/lib/api/client";
import { formatDateTime, formatPrice } from "@/lib/format";
import { routes } from "@/lib/routes";
import { AdminSkeleton } from "./admin-frame";
import { CancelByShop } from "./cancel-by-shop";
import { NextStep } from "./next-step";
import { shopBadge, type ShopOrder } from "./shop-order";
import { useOrderAction, useShopOrder, type OrderAction } from "./use-shop-orders";

/** One order as the shop sees it: what to do next, and everything needed to do it. */
export function ShopOrderDetails({ id }: { id: string }) {
  const { data: order, isError, error, isFetching, refetch } = useShopOrder(id);

  if (order) {
    return (
      <>
        {isError && (
          <div role="alert" className="mb-3 flex flex-wrap items-center gap-4 panel lg:mb-4">
            <p className="font-medium text-madder">
              We could not update this page. The order may have changed.
            </p>
            <Button
              size="sm"
              variant="secondary"
              loading={isFetching}
              onClick={() => void refetch()}
            >
              Try again
            </Button>
          </div>
        )}
        <Details order={order} />
      </>
    );
  }
  if (!isError) return <AdminSkeleton />;
  return (
    <div className="panel">
      <BackLink />
      {error instanceof ApiError && [400, 404].includes(error.status) ? (
        <Message heading="h1" title="We could not find this order">
          It may have been deleted.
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
          Check your connection and try again.
        </Message>
      )}
    </div>
  );
}

const BackLink = () => (
  <Link
    href={routes.adminOrders()}
    className="mb-2 -ml-1 inline-flex min-h-11 items-center gap-1 type-small font-medium underline-offset-4 hover:underline"
  >
    <ChevronLeft aria-hidden className="size-4" />
    All orders
  </Link>
);

function Details({ order }: { order: ShopOrder }) {
  const heading = useRef<HTMLHeadingElement>(null);
  const { label, tone } = shopBadge[order.status];
  const act = useOrderAction(order._id);
  const [problem, setProblem] = useState("");

  // Next.js keeps this page in memory after leaving it. An old message must not stay in it.
  useEffect(() => () => setProblem(""), []);

  const run = async (action: OrderAction) => {
    setProblem("");
    try {
      await act.mutateAsync(action);
    } catch (error) {
      // The customer or a colleague was faster. Trying again cannot help, so the page explains it.
      if (!(error instanceof ApiError && error.status === 409)) throw error;
      setProblem("This order was changed in the meantime. Please look at its status again.");
    }
    // The button that was pressed is gone, so the keyboard goes on at the top, beside the new status.
    heading.current?.focus();
  };

  return (
    <div className="space-y-3 lg:space-y-4">
      <div className="panel">
        <BackLink />
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
              <h1 ref={heading} tabIndex={-1} className="type-h2 outline-none">
                Order {order.orderNumber}
              </h1>
              <p role="status">
                <Badge tone={tone}>{label}</Badge>
              </p>
            </div>
            <p className="mt-1 text-ink-soft">Placed on {formatDateTime(order.createdAt)}</p>
          </div>
          {order.canCancel && <CancelByShop order={order} run={run} />}
        </div>
        <div className="mt-5">
          <FormAlert>{problem}</FormAlert>
        </div>
        <div className="mt-5 border-t border-line">
          <Section id="next-step" title="Next step" className="pb-0">
            {/* A new status starts with an empty form and without the last problem. */}
            <NextStep key={order.status} order={order} run={run} />
          </Section>
        </div>
      </div>

      <div className="grid grid-cols-1 items-start gap-3 lg:grid-cols-[minmax(0,1fr)_24rem] lg:gap-4">
        <div className="panel">
          <Section id="items" title="Items to send" className="pt-0">
            <ul className="-mt-2 divide-y divide-line">
              {order.items.map((item) => (
                <li key={item._id} className="py-4 last:pb-0">
                  <ItemLine
                    {...item}
                    href={routes.product(item.product)}
                    total={item.unitDiscountedPrice * item.quantity}
                  />
                </li>
              ))}
            </ul>
          </Section>
          <Section id="payment" title="Payment" divided className="pb-0">
            <TotalLines totals={order} />
            <p className="mt-3 text-ink-soft">{paymentText(order)}</p>
          </Section>
        </div>
        <div className="panel">
          <Section id="address" title="Deliver to" className="pt-0">
            <AddressText address={order.shippingAddress} />
          </Section>
          <Section id="customer" title="Customer" divided>
            {order.customer ? (
              <div className="wrap-anywhere">
                <p className="font-semibold">
                  {order.customer.firstName} {order.customer.lastName}
                </p>
                <a href={`mailto:${order.customer.email}`} className="link-stitch">
                  {order.customer.email}
                </a>
                {order.customer.mobileNo && (
                  <p className="text-ink-soft">Mobile: {order.customer.mobileNo}</p>
                )}
              </div>
            ) : (
              <p className="text-ink-soft">This account no longer exists.</p>
            )}
          </Section>
          {order.shipment && (
            <div className="border-t border-line">
              <Shipment shipment={order.shipment} />
            </div>
          )}
          <Section id="progress" title="Progress" divided className="pb-0">
            <Timeline steps={timeline(order)} />
            {order.cancellation && (
              <p className="text-ink-soft">
                Cancelled by the {order.cancellation.by === "SHOP" ? "shop" : "customer"}
                {order.cancellation.reason && `: ${order.cancellation.reason}`}
              </p>
            )}
          </Section>
        </div>
      </div>
    </div>
  );
}

const paymentText = ({ paymentStatus, totalDiscountedPrice }: ShopOrder) =>
  ({
    PENDING: `Cash on delivery. The courier collects ${formatPrice(totalDiscountedPrice)}.`,
    PAID: `${formatPrice(totalDiscountedPrice)} was collected in cash.`,
    CANCELLED: "Nothing to collect. The order was cancelled.",
  })[paymentStatus];
