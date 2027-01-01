"use client";

import { ArrowDown, ArrowUp } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Message } from "@/components/ui/message";
import { Skeleton } from "@/components/ui/skeleton";
import { ItemPhoto } from "@/features/bag/item-photo";
import type { Dashboard } from "@/lib/api/types";
import { cn } from "@/lib/cn";
import { formatPrice } from "@/lib/format";
import { routes } from "@/lib/routes";
import { sizeLabel } from "@/lib/stock";
import { GroupLinks, UpdateFailed } from "./admin-list";
import { changeOf, readSpan, salesSpans, toBars, type SalesSpan } from "./dashboard";
import { SalesChart } from "./sales-chart";
import { orderGroups } from "./shop-order";
import { productGroups } from "./shop-product";
import { returnGroups } from "./shop-return";
import { useDashboard } from "./use-dashboard";
import { useOrderCounts } from "./use-shop-orders";
import { useProductCounts } from "./use-shop-products";
import { useReturnCounts } from "./use-shop-returns";

/** The first page of the shop admin: what to do now, and how the shop is doing. */
export const ShopDashboard = () => (
  <div className="space-y-3 lg:space-y-4">
    <Waiting />
    <Sales />
  </div>
);

function Waiting() {
  const orders = useOrderCounts();
  const returns = useReturnCounts();
  const products = useProductCounts();
  const all = [orders, returns, products];
  const failed = all.filter(({ isError }) => isError);

  const tiles = [
    { ...orderGroups.new, things: "Orders", count: orders.data?.PLACED, show: "new" },
    { ...orderGroups.packing, things: "Orders", count: orders.data?.CONFIRMED, show: "packing" },
    { ...returnGroups.new, things: "Returns", count: returns.data?.REQUESTED, show: "new" },
    {
      ...returnGroups.received,
      things: "Returns",
      count: returns.data?.RECEIVED,
      show: "received",
    },
    { ...productGroups.low, things: "Products", count: products.data?.LOW_STOCK, show: "low" },
    {
      ...productGroups.soldout,
      things: "Products",
      count: products.data?.SOLD_OUT,
      show: "soldout",
    },
  ] as const;
  const listOf = {
    Orders: routes.adminOrders,
    Returns: routes.adminReturns,
    Products: routes.adminProducts,
  };

  return (
    <section aria-labelledby="waiting" className="panel">
      <h1 className="type-h2">Dashboard</h1>
      <h2 id="waiting" className="mt-4 mb-3 type-h3">
        Waiting for you
      </h2>
      {failed.length > 0 && (
        <UpdateFailed
          busy={failed.some(({ isFetching }) => isFetching)}
          retry={() => Promise.all(failed.map(({ refetch }) => refetch()))}
          className="mb-4"
        >
          We could not load all of these numbers.
        </UpdateFailed>
      )}
      <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:gap-3 xl:grid-cols-6">
        {tiles.map(({ things, label, count, show }) => (
          <li key={`${things} ${label}`}>
            {/* Marigold means that there is something to do, as in the lists. */}
            <Link
              href={listOf[things]({ show })}
              className={cn(
                "flex h-full flex-col rounded-md border px-3.5 py-3 transition-colors hover:border-ink",
                count ? "border-marigold bg-marigold-wash" : "border-line",
              )}
            >
              <span className="type-caption text-ink-soft">{things}</span>
              <span className="mb-auto pb-2 type-small font-semibold">{label}</span>
              <span className="type-h2">{count ?? "–"}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Sales() {
  const span = readSpan(useSearchParams().get("days"));
  const { data, isError, isFetching, isPlaceholderData, refetch } = useDashboard(span.days);

  return (
    <>
      <section aria-labelledby="sales" className="panel" aria-busy={isPlaceholderData}>
        <div className="flex flex-wrap items-center justify-between gap-x-8">
          <h2 id="sales" className="type-h3">
            Sales
          </h2>
          <GroupLinks
            label="Which time to show"
            current={span.label}
            groups={salesSpans.map(({ days, label }) => ({
              name: label,
              label,
              href: routes.adminDashboard(days),
            }))}
          />
        </div>
        {isError && data && (
          <UpdateFailed busy={isFetching} retry={refetch} className="mb-4">
            We could not update the sales. They may be out of date.
          </UpdateFailed>
        )}
        {data ? (
          <div className={cn("transition-opacity", isPlaceholderData && "opacity-50 delay-150")}>
            <Figures data={data} span={span} />
            {data.current.orders ? (
              <SalesChart bars={toBars(data.daily)} />
            ) : (
              <Message title="No orders in this time" />
            )}
            <p className="mt-2 max-w-prose type-small text-ink-soft">
              An order counts on the day it was placed. Cancelled and unpaid orders do not count.
            </p>
          </div>
        ) : isError ? (
          <Message
            title="We could not load the sales"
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
            <span className="sr-only">Loading the sales</span>
            <Skeleton className="h-20" />
            <Skeleton className="h-72" />
          </div>
        )}
      </section>
      {data && (
        <div
          className={cn(
            "grid items-start gap-3 transition-opacity lg:grid-cols-2 lg:gap-4",
            isPlaceholderData && "opacity-50 delay-150",
          )}
        >
          <Products
            id="best-sellers"
            title="Best sellers"
            products={data.bestSellers}
            nothing="Nothing was sold in this time."
            detail={({ pieces }) => (
              <p className="type-small text-ink-soft">{piecesText(pieces)}</p>
            )}
          />
          <Products
            id="running-low"
            title="Running low"
            products={data.runningLow}
            nothing="Every size has enough pieces."
            detail={({ pieces, sizes }) => (
              <>
                <p className="type-small font-medium text-madder">
                  {sizes.map(leftText).join(", ")}
                </p>
                <p className="type-small text-ink-soft">{piecesText(pieces)}</p>
              </>
            )}
          />
        </div>
      )}
    </>
  );
}

const piecesText = (pieces: number) =>
  pieces ? `${pieces} sold in this time` : "None sold in this time";
const leftText = ({ name, quantity }: { name: string; quantity: number }) =>
  `${sizeLabel(name)}: ${quantity ? `${quantity} left` : "sold out"}`;

function Figures({ data: { current, previous }, span }: { data: Dashboard; span: SalesSpan }) {
  const average = ({ sales, orders }: { sales: number; orders: number }) =>
    orders ? Math.round(sales / orders) : 0;
  const figures = [
    {
      label: "Sales",
      now: current.sales,
      before: previous.sales,
      format: formatPrice,
      moreIsGood: true,
    },
    {
      label: "Orders",
      now: current.orders,
      before: previous.orders,
      format: String,
      moreIsGood: true,
    },
    {
      label: "Average order",
      now: average(current),
      before: average(previous),
      format: formatPrice,
      moreIsGood: true,
    },
    // Sales do not get smaller by it, so it is shown beside them.
    {
      label: "Refunds for returns",
      now: current.refunded,
      before: previous.refunded,
      format: formatPrice,
      moreIsGood: false,
    },
  ];
  return (
    <>
      <dl className="grid grid-cols-2 gap-x-6 gap-y-5 lg:grid-cols-4">
        {figures.map(({ label, now, before, format, moreIsGood }) => {
          const change = changeOf(now, before);
          const isGood = change && (change.direction === "up") === moreIsGood;
          const Arrow = change?.direction === "up" ? ArrowUp : ArrowDown;
          return (
            <div key={label}>
              <dt className="type-small text-ink-soft">{label}</dt>
              <dd className="type-h2">{format(now)}</dd>
              <dd
                className={cn(
                  "mt-0.5 flex items-center gap-1 type-small font-medium",
                  !change || change.direction === "same"
                    ? "text-ink-soft"
                    : isGood
                      ? "text-leaf"
                      : "text-madder",
                )}
              >
                {change && change.direction !== "same" && <Arrow aria-hidden className="size-4" />}
                {change ? change.text : `${format(0)} before`}
              </dd>
            </div>
          );
        })}
      </dl>
      <p className="mt-3 type-small text-ink-soft">
        Compared with the {span.label} before, until the same time of the day.
      </p>
    </>
  );
}

type ProductsProps<Item> = {
  id: string;
  title: string;
  products: Item[];
  nothing: string;
  detail: (product: Item) => ReactNode;
};

const Products = <Item extends { _id: string; title: string; imageUrl: string }>({
  id,
  title,
  products,
  nothing,
  detail,
}: ProductsProps<Item>) => (
  <section aria-labelledby={id} className="panel">
    <h2 id={id} className="mb-2 type-h3">
      {title}
    </h2>
    {products.length ? (
      <ol className="divide-y divide-line">
        {products.map((product) => (
          <li
            key={product._id}
            className="relative flex items-center gap-4 py-3 transition-colors last:pb-0"
          >
            <ItemPhoto src={product.imageUrl} className="w-12" />
            <div className="min-w-0">
              <Link
                href={routes.adminProduct(product._id)}
                className="line-clamp-2 font-semibold wrap-anywhere underline-offset-4 after:absolute after:inset-0 hover:underline"
              >
                {product.title}
              </Link>
              {detail(product)}
            </div>
          </li>
        ))}
      </ol>
    ) : (
      <p className="text-ink-soft">{nothing}</p>
    )}
  </section>
);
