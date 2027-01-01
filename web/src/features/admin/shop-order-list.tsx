"use client";

import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Message } from "@/components/ui/message";
import { itemCount } from "@/features/bag/summary";
import type { ShopOrder } from "@/lib/api/types";
import { formatDateTime, formatPrice } from "@/lib/format";
import { routes } from "@/lib/routes";
import { wholeNumber } from "@/lib/whole-number";
import { AdminResults, AdminSearch, GroupLinks } from "./admin-list";
import {
  isShopOrderGroup,
  orderGroups,
  readSearch,
  shopBadge,
  type ShopOrderGroup,
} from "./shop-order";
import { useOrderCounts, useShopOrders } from "./use-shop-orders";

const groups = Object.keys(orderGroups).filter(isShopOrderGroup);

/** Every order of the shop. The group, the search and the page are kept in the address. */
export function ShopOrderList() {
  const params = useSearchParams();
  const search = params.get("search")?.trim() ?? "";
  const show = params.get("show");
  const group = !search && isShopOrderGroup(show) ? show : "all";
  const page = wholeNumber(params.get("page"), 1, 100_000) ?? 1;
  const { data: counts } = useOrderCounts();

  return (
    <div className="panel">
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
        <h1 className="type-h2">Orders</h1>
        <AdminSearch
          name="Orders"
          label="Order number or email"
          search={search}
          href={(text) => routes.adminOrders({ search: text })}
        />
      </div>
      <GroupLinks
        label="Which orders to show"
        current={search ? undefined : group}
        groups={groups.map((name) => {
          const { label, status } = orderGroups[name];
          return {
            name,
            label,
            count: status && counts?.[status],
            href: routes.adminOrders({ show: name }),
          };
        })}
      />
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

const ShowAll = () => (
  <Button asChild variant="secondary">
    <Link href={routes.adminOrders()}>Show all orders</Link>
  </Button>
);

type ResultsProps = { group: ShopOrderGroup; search: string; page: number };

const Results = ({ group, search, page }: ResultsProps) => (
  <AdminResults
    list={useShopOrders({ group, search, page })}
    things="orders"
    page={page}
    href={(next) => routes.adminOrders({ show: group, search, page: next })}
    nothing={search ? `No order found for ${search}` : "No orders here"}
    showAll={(search || group !== "all") && <ShowAll />}
    row={(order) => <OrderRow key={order._id} order={order} />}
  />
);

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
          <p className="truncate type-small text-ink-soft">
            {itemCount(order.totalItems)}, {order.paymentMethod === "COD" ? "cash" : "online"}
          </p>
        </div>
        <div className="max-lg:self-center max-lg:text-right">
          <Badge tone={tone}>{label}</Badge>
        </div>
      </div>
      <ChevronRight aria-hidden className="size-5 shrink-0 text-ink-soft" />
    </li>
  );
}
