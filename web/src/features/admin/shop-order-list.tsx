"use client";

import { ChevronRight, Search } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Message } from "@/components/ui/message";
import { Pagination } from "@/components/ui/pagination";
import { Skeleton } from "@/components/ui/skeleton";
import { itemCount } from "@/features/bag/summary";
import { cn } from "@/lib/cn";
import { formatDateTime, formatPrice } from "@/lib/format";
import { routes } from "@/lib/routes";
import { wholeNumber } from "@/lib/whole-number";
import { isShopOrderGroup, orderGroups, readSearch, shopBadge, type ShopOrder } from "./shop-order";
import { useOrderCounts, useShopOrders } from "./use-shop-orders";

const groups = Object.keys(orderGroups).filter(isShopOrderGroup);

/** Every order of the shop. The group, the search and the page are kept in the address. */
export function ShopOrderList() {
  const params = useSearchParams();
  const search = params.get("search")?.trim() ?? "";
  const show = params.get("show");
  const group = !search && isShopOrderGroup(show) ? show : "all";
  const page = wholeNumber(params.get("page"), 1, 100_000) ?? 1;

  return (
    <div className="panel">
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
        <h1 className="type-h2">Orders</h1>
        <SearchOrders key={search} search={search} />
      </div>
      <Groups current={search ? undefined : group} />
      {search && !readSearch(search) ? (
        <Message title="We cannot search for this" action={<ShowAll />}>
          Enter an order number such as TA-10245, or the customer&apos;s whole email address.
        </Message>
      ) : (
        <Results group={group} search={search} page={page} />
      )}
    </div>
  );
}

function SearchOrders({ search }: { search: string }) {
  const router = useRouter();
  return (
    <form
      role="search"
      noValidate
      aria-label="Orders"
      className="flex w-full items-end gap-2 sm:max-w-md"
      onSubmit={(event) => {
        event.preventDefault();
        const text = new FormData(event.currentTarget).get("search");
        router.push(routes.adminOrders({ search: String(text ?? "").trim() }));
      }}
    >
      <Field
        label="Order number or email"
        name="search"
        type="search"
        required
        defaultValue={search}
        maxLength={254}
        className="min-w-0 flex-1"
      />
      <Button type="submit" variant="secondary" className="h-12">
        <Search aria-hidden />
        <span className="max-sm:sr-only">Search</span>
      </Button>
    </form>
  );
}

function Groups({ current }: { current: string | undefined }) {
  const { data: counts } = useOrderCounts();
  return (
    <nav aria-label="Which orders to show" className="mt-5 mb-5">
      <ul className="flex flex-wrap gap-2">
        {groups.map((name) => {
          const { label, status } = orderGroups[name];
          return (
            <li key={name}>
              <Link
                href={routes.adminOrders({ show: name })}
                scroll={false}
                aria-current={name === current ? "true" : undefined}
                className={cn(
                  "flex h-11 items-center gap-2 rounded-sm border px-3.5 font-medium transition-colors",
                  name === current
                    ? "border-ink bg-ink text-white"
                    : "border-line-strong hover:border-ink",
                )}
              >
                {label}
                {status && counts && <span className="tabular-nums">{counts[status]}</span>}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

const ShowAll = () => (
  <Button asChild variant="secondary">
    <Link href={routes.adminOrders()}>Show all orders</Link>
  </Button>
);

type ResultsProps = Parameters<typeof useShopOrders>[0];

function Results({ group, search, page }: ResultsProps) {
  const { data, isError, isFetching, isPlaceholderData, refetch } = useShopOrders({
    group,
    search,
    page,
  });

  if (!data) {
    return isError ? (
      <Message
        title="We could not load the orders"
        action={
          <Button loading={isFetching} onClick={() => void refetch()}>
            Try again
          </Button>
        }
      >
        Check your connection and try again.
      </Message>
    ) : (
      <div role="status" className="space-y-3">
        <span className="sr-only">Loading orders</span>
        {[1, 2, 3, 4].map((key) => (
          <Skeleton key={key} className="h-20" />
        ))}
      </div>
    );
  }

  const isPastEnd = data.totalItems > 0;
  const nothing = search ? `No order found for ${search}` : "No orders here";
  return (
    <div
      aria-busy={isPlaceholderData}
      className={cn("transition-opacity", isPlaceholderData && "opacity-50 delay-150")}
    >
      {data.content.length ? (
        <ul className="divide-y divide-line border-y border-line">
          {data.content.map((order) => (
            <OrderRow key={order._id} order={order} />
          ))}
        </ul>
      ) : (
        <Message
          title={isPastEnd ? "There are no orders on this page" : nothing}
          action={(isPastEnd || search || group !== "all") && <ShowAll />}
        />
      )}
      <div className="mt-6 empty:hidden">
        {/* While another list loads, the number of pages still belongs to the old one. */}
        {data.group === group && data.search === search && (
          <Pagination
            current={page}
            total={data.totalPages}
            href={(next) => routes.adminOrders({ show: group, search, page: next })}
          />
        )}
      </div>
    </div>
  );
}

function OrderRow({ order }: { order: ShopOrder }) {
  const { label, tone } = shopBadge[order.status];
  const { firstName, lastName, city, state } = order.shippingAddress;
  return (
    <li className="relative flex items-center gap-3 px-2 py-3 transition-colors hover:bg-mist">
      <div className="grid min-w-0 flex-1 grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-2 lg:grid-cols-[13rem_minmax(0,1.2fr)_minmax(0,1fr)_10rem] lg:items-center lg:gap-x-6">
        <div className="max-lg:order-first">
          {/* The link covers the whole row. */}
          <Link
            href={routes.adminOrder(order._id)}
            className="font-semibold after:absolute after:inset-0"
          >
            <span className="sr-only">Order </span>
            {order.orderNumber}
          </Link>
          <p className="type-small text-ink-soft">{formatDateTime(order.createdAt)}</p>
        </div>
        <div className="min-w-0">
          <p className="truncate font-medium">
            {firstName} {lastName}
          </p>
          <p className="truncate type-small text-ink-soft">
            {city}, {state}
          </p>
        </div>
        <div className="max-lg:order-first max-lg:col-start-2 max-lg:text-right">
          <p className="font-medium tabular-nums">{formatPrice(order.totalDiscountedPrice)}</p>
          <p className="truncate type-small text-ink-soft">{itemCount(order.totalItems)}</p>
        </div>
        <div className="max-lg:self-center max-lg:text-right">
          <Badge tone={tone}>{label}</Badge>
        </div>
      </div>
      <ChevronRight aria-hidden className="size-5 shrink-0 text-ink-soft" />
    </li>
  );
}
