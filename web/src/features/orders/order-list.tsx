"use client";

import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Message } from "@/components/ui/message";
import { Pagination } from "@/components/ui/pagination";
import { Skeleton } from "@/components/ui/skeleton";
import { ItemPhoto } from "@/features/bag/item-photo";
import { itemCount } from "@/features/bag/summary";
import type { Order } from "@/lib/api/types";
import { cn } from "@/lib/cn";
import { formatDate, formatPrice } from "@/lib/format";
import { routes } from "@/lib/routes";
import { wholeNumber } from "@/lib/whole-number";
import { isOrderGroup, orderGroups, progressText, statusBadge, type OrderGroup } from "./progress";
import { useOrders } from "./use-order";

const groups = Object.keys(orderGroups).filter(isOrderGroup);

/** The customer's orders. The chosen group and page are kept in the address. */
export function OrderList() {
  const params = useSearchParams();
  const show = params.get("show");
  const group = isOrderGroup(show) ? show : "all";
  const page = wholeNumber(params.get("page"), 1, 100_000) ?? 1;
  const { data, isError, isFetching, isPlaceholderData, refetch } = useOrders(group, page);

  return (
    <>
      <h1 className="type-h2">My orders</h1>
      <nav aria-label="Which orders to show" className="mt-4 mb-5">
        <ul className="flex flex-wrap gap-2">
          {groups.map((name) => (
            <li key={name}>
              <Link
                href={routes.orders(name)}
                scroll={false}
                aria-current={name === group ? "true" : undefined}
                className={cn(
                  "flex h-11 items-center rounded-sm border px-4 font-medium transition-colors",
                  name === group
                    ? "border-ink bg-ink text-white"
                    : "border-line-strong hover:border-ink",
                )}
              >
                {orderGroups[name].label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      {data ? (
        <div
          aria-busy={isPlaceholderData}
          className={cn("transition-opacity", isPlaceholderData && "opacity-50 delay-150")}
        >
          {data.content.length ? (
            <ul className="grid grid-cols-1 gap-3">
              {data.content.map((order) => (
                <OrderCard key={order._id} order={order} />
              ))}
            </ul>
          ) : (
            <NoOrders group={group} isPastEnd={data.totalItems > 0} />
          )}
          <div className="mt-6 empty:hidden">
            {/* While another group loads, the number of pages still belongs to the old one. */}
            {data.group === group && (
              <Pagination
                current={page}
                total={data.totalPages}
                href={(next) => routes.orders(group, next)}
              />
            )}
          </div>
        </div>
      ) : isError ? (
        <Message
          title="We could not load your orders"
          action={
            <Button loading={isFetching} onClick={() => void refetch()}>
              Try again
            </Button>
          }
        >
          Your orders are safe. Check your connection and try again.
        </Message>
      ) : (
        <OrdersSkeleton />
      )}
    </>
  );
}

function OrderCard({ order }: { order: Order }) {
  const { label, tone } = statusBadge(order.status);
  const [first, ...others] = order.items;
  const more = others.length;
  const inReturn = order.items.reduce((sum, item) => sum + item.inReturn, 0);

  return (
    <li className="relative flex gap-4 rounded-md border border-line p-3 transition-colors hover:border-ink sm:p-4">
      <ItemPhoto src={first?.imageUrl} className="w-18 self-start sm:w-20" />
      <div className="min-w-0 flex-1">
        <Badge tone={tone}>{label}</Badge>
        <p className="mt-1.5 font-semibold">{progressText(order)}</p>
        {inReturn > 0 && <p className="font-medium text-indigo">Return of {itemCount(inReturn)}</p>}
        <p className="mt-0.5 truncate text-ink-soft">
          {first?.title}
          {more > 0 && ` and ${more} more`}
        </p>
        <p className="mt-2 type-small text-ink-soft">
          {/* The link covers the whole card, and its text is what a screen reader reads out. */}
          <Link
            href={routes.order(order._id)}
            className="font-semibold whitespace-nowrap text-ink after:absolute after:inset-0 after:rounded-md"
          >
            <span className="sr-only">Order </span>
            {order.orderNumber}
          </Link>
          , {formatDate(order.createdAt)}
        </p>
        <p className="type-small text-ink-soft tabular-nums">
          {itemCount(order.totalItems)}, {formatPrice(order.totalDiscountedPrice)}
        </p>
      </div>
      <ChevronRight aria-hidden className="size-5 shrink-0 self-center text-ink-soft" />
    </li>
  );
}

const emptyTitles: Record<OrderGroup, string> = {
  all: "No orders yet",
  open: "Nothing is on the way",
  delivered: "Nothing has been delivered yet",
  cancelled: "No cancelled orders",
};

function NoOrders({ group, isPastEnd }: { group: OrderGroup; isPastEnd: boolean }) {
  if (isPastEnd || group !== "all") {
    return (
      <Message
        title={isPastEnd ? "There are no orders on this page" : emptyTitles[group]}
        action={
          <Button asChild variant="secondary">
            <Link href={routes.orders(isPastEnd ? group : "all")}>
              {isPastEnd ? "Go to the first page" : "Show all orders"}
            </Link>
          </Button>
        }
      />
    );
  }
  return (
    <Message
      title={emptyTitles.all}
      action={
        <Button asChild>
          <Link href={routes.products()}>Start shopping</Link>
        </Button>
      }
    >
      Everything you order appears here, and you can follow it to your door.
    </Message>
  );
}

const OrdersSkeleton = () => (
  <div role="status" className="space-y-3">
    <span className="sr-only">Loading your orders</span>
    {[1, 2, 3].map((key) => (
      <Skeleton key={key} className="h-38" />
    ))}
  </div>
);

export const OrderListSkeleton = () => (
  <div className="space-y-5">
    <Skeleton className="h-8 w-40" />
    <Skeleton className="h-11 w-72 max-w-full" />
    <OrdersSkeleton />
  </div>
);
