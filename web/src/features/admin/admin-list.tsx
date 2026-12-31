"use client";

import { Search } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Message } from "@/components/ui/message";
import { Pagination } from "@/components/ui/pagination";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/cn";
import type { useShopList } from "./use-shop-list";

type AdminSearchProps = {
  /** What is searched, such as "Orders". */
  name: string;
  /** What to type, such as "Order number or email". */
  label: string;
  search: string;
  href: (search: string) => string;
};

/** The search above a list. The text is kept in the address. */
export function AdminSearch({ name, label, search, href }: AdminSearchProps) {
  const router = useRouter();
  return (
    <form
      // A new search starts with a new input.
      key={search}
      role="search"
      noValidate
      aria-label={name}
      className="flex w-full items-end gap-2 sm:max-w-md"
      onSubmit={(event) => {
        event.preventDefault();
        const text = new FormData(event.currentTarget).get("search");
        router.push(href(String(text ?? "").trim()));
      }}
    >
      <Field
        label={label}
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

type GroupLinksProps = {
  /** Such as "Which orders to show". */
  label: string;
  groups: { name: string; label: string; count?: number; href: string }[];
  /** None while searching, because a search looks through every group. */
  current: string | undefined;
};

export const GroupLinks = ({ label, groups, current }: GroupLinksProps) => (
  <nav aria-label={label} className="mt-5 mb-5">
    <ul className="flex flex-wrap gap-2">
      {groups.map(({ name, label, count, href }) => (
        <li key={name}>
          <Link
            href={href}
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
            {count !== undefined && <span className="tabular-nums">{count}</span>}
          </Link>
        </li>
      ))}
    </ul>
  </nav>
);

type UpdateFailedProps = {
  children: string;
  busy: boolean;
  retry: () => unknown;
  className?: string;
};

/** Above something that is still on the screen but may be out of date. */
export const UpdateFailed = ({ children, busy, retry, className }: UpdateFailedProps) => (
  <div role="alert" className={cn("flex flex-wrap items-center gap-4", className)}>
    <p className="font-medium text-madder">{children}</p>
    <Button size="sm" variant="secondary" loading={busy} onClick={() => void retry()}>
      Try again
    </Button>
  </div>
);

type AdminResultsProps<Item> = {
  list: ReturnType<typeof useShopList<Item>>;
  /** Such as "orders". */
  things: string;
  page: number;
  href: (page: number) => string;
  /** The title when nothing was found. */
  nothing: string;
  /** Leads back to the whole list, when this is only a part of it. */
  showAll?: ReactNode;
  /** One row, with the key of its item. */
  row: (item: Item) => ReactNode;
};

/** The rows with their pages, or why there are none. */
export function AdminResults<Item>({
  list: { data, isError, isFetching, isPlaceholderData, isOtherList, refetch },
  things,
  page,
  href,
  nothing,
  showAll,
  row,
}: AdminResultsProps<Item>) {
  if (!data) {
    return isError ? (
      <Message
        title={`We could not load the ${things}`}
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
        <span className="sr-only">Loading {things}</span>
        {[1, 2, 3, 4].map((key) => (
          <Skeleton key={key} className="h-20" />
        ))}
      </div>
    );
  }

  const isPastEnd = data.totalItems > 0;
  return (
    <div
      aria-busy={isPlaceholderData}
      className={cn("transition-opacity", isPlaceholderData && "opacity-50 delay-150")}
    >
      {isError && (
        <UpdateFailed busy={isFetching} retry={refetch} className="mb-4">
          {`We could not update the ${things}. This list may be out of date.`}
        </UpdateFailed>
      )}
      {data.content.length ? (
        <ul className="divide-y divide-line border-y border-line">{data.content.map(row)}</ul>
      ) : (
        <Message
          title={isPastEnd ? `There are no ${things} on this page` : nothing}
          action={
            isPastEnd ? (
              <Button asChild variant="secondary">
                <Link href={href(1)}>Go to page 1</Link>
              </Button>
            ) : (
              showAll
            )
          }
        />
      )}
      <div className="mt-6 empty:hidden">
        {/* While another list loads, the number of pages still belongs to the old one. */}
        {!isOtherList && <Pagination current={page} total={data.totalPages} href={href} />}
      </div>
    </div>
  );
}
