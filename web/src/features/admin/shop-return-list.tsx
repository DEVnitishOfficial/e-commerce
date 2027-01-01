"use client";

import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Message } from "@/components/ui/message";
import { itemCount } from "@/features/bag/summary";
import type { ShopReturn } from "@/lib/api/types";
import { formatDateTime } from "@/lib/format";
import { routes } from "@/lib/routes";
import { wholeNumber } from "@/lib/whole-number";
import { AdminResults, AdminSearch, GroupLinks } from "./admin-list";
import {
  isReturnGroup,
  readReturnSearch,
  returnAim,
  returnGroups,
  shopReasonText,
  shopReturnBadge,
  type ReturnGroup,
} from "./shop-return";
import { useReturnCounts, useShopReturns } from "./use-shop-returns";

const groups = Object.keys(returnGroups).filter(isReturnGroup);

/** Every return of the shop. The group, the search and the page are kept in the address. */
export function ShopReturnList() {
  const params = useSearchParams();
  const search = params.get("search")?.trim() ?? "";
  const show = params.get("show");
  const group = !search && isReturnGroup(show) ? show : "all";
  const page = wholeNumber(params.get("page"), 1, 100_000) ?? 1;
  const { data: counts } = useReturnCounts();

  return (
    <div className="panel">
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
        <h1 className="type-h2">Returns</h1>
        <AdminSearch
          name="Returns"
          label="Return or order number, or email"
          search={search}
          href={(text) => routes.adminReturns({ search: text })}
        />
      </div>
      <GroupLinks
        label="Which returns to show"
        current={search ? undefined : group}
        groups={groups.map((name) => {
          const { label, status } = returnGroups[name];
          return {
            name,
            label,
            count: status && counts?.[status],
            href: routes.adminReturns({ show: name }),
          };
        })}
      />
      {search && !readReturnSearch(search) ? (
        <Message title="We cannot search for this" action={<ShowAll />}>
          Enter a return number such as RT-10012, an order number such as TA-10245, or the
          customer&apos;s whole email address.
        </Message>
      ) : (
        <Results group={group} search={search} page={page} />
      )}
    </div>
  );
}

const ShowAll = () => (
  <Button asChild variant="secondary">
    <Link href={routes.adminReturns()}>Show all returns</Link>
  </Button>
);

type ResultsProps = { group: ReturnGroup; search: string; page: number };

const Results = ({ group, search, page }: ResultsProps) => (
  <AdminResults
    list={useShopReturns({ group, search, page })}
    things="returns"
    page={page}
    href={(next) => routes.adminReturns({ show: group, search, page: next })}
    nothing={search ? `No return found for ${search}` : "No returns here"}
    showAll={(search || group !== "all") && <ShowAll />}
    row={(found) => <ReturnRow key={found._id} found={found} />}
  />
);

function ReturnRow({ found }: { found: ShopReturn }) {
  const { label, tone } = shopReturnBadge[found.status];
  const { customer, items } = found;
  return (
    <li className="relative flex items-center gap-3 px-2 py-3 transition-colors hover:bg-mist">
      <div className="grid min-w-0 flex-1 grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-2 lg:grid-cols-[13rem_minmax(0,1.2fr)_minmax(0,1fr)_12rem] lg:items-center lg:gap-x-6">
        <div>
          {/* The link covers the whole row. */}
          <Link
            href={routes.adminReturn(found._id)}
            className="font-semibold after:absolute after:inset-0"
          >
            <span className="sr-only">Return </span>
            {found.returnNumber}
          </Link>
          <p className="type-small text-ink-soft">{formatDateTime(found.createdAt)}</p>
        </div>
        <div className="min-w-0 max-lg:order-last max-lg:col-span-2">
          <p className="truncate font-medium">
            {customer ? `${customer.firstName} ${customer.lastName}` : "Account deleted"}
          </p>
          <p className="truncate type-small text-ink-soft">{shopReasonText[found.reason]}</p>
        </div>
        <div className="max-lg:text-right">
          <p className="font-medium tabular-nums">{returnAim(found)}</p>
          <p className="type-small text-ink-soft">
            {itemCount(items.reduce((sum, { quantity }) => sum + quantity, 0))}
          </p>
        </div>
        <div className="max-lg:order-last max-lg:col-span-2">
          <Badge tone={tone}>{label}</Badge>
        </div>
      </div>
      <ChevronRight aria-hidden className="size-5 shrink-0 text-ink-soft" />
    </li>
  );
}
