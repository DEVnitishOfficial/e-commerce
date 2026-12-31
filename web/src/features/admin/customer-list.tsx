"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { User } from "@/features/account/user";
import { countText } from "@/features/reviews/review";
import { formatDate } from "@/lib/format";
import { routes } from "@/lib/routes";
import { wholeNumber } from "@/lib/whole-number";
import { AdminResults, AdminSearch } from "./admin-list";
import { useShopList } from "./use-shop-list";

type Customer = User & { orderCount: number };

/** Everyone with an account, newest first. */
export function CustomerList() {
  const params = useSearchParams();
  const search = params.get("search")?.trim().slice(0, 254) ?? "";
  const page = wholeNumber(params.get("page"), 1, 100_000) ?? 1;
  const list = useShopList<Customer>("shop-customers", "/user/allusers", {
    choice: { search: search || undefined },
    page,
  });

  return (
    <div className="panel">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
        <h1 className="type-h2">Customers</h1>
        <AdminSearch
          name="Customers"
          label="Name, email or mobile number"
          search={search}
          href={(text) => routes.adminCustomers({ search: text })}
        />
      </div>
      <AdminResults
        list={list}
        things="customers"
        page={page}
        href={(next) => routes.adminCustomers({ search, page: next })}
        nothing={search ? `No customer found for ${search}` : "No customers yet"}
        showAll={
          search && (
            <Button asChild variant="secondary">
              <Link href={routes.adminCustomers()}>Show all customers</Link>
            </Button>
          )
        }
        row={(customer) => <CustomerRow key={customer._id} customer={customer} />}
      />
    </div>
  );
}

const CustomerRow = ({ customer }: { customer: Customer }) => (
  <li className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-6 gap-y-1 px-2 py-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)_14rem_7rem]">
    <div className="min-w-0">
      <p className="font-semibold wrap-anywhere">
        {customer.firstName} {customer.lastName}
        {customer.role === "ADMIN" && (
          <Badge tone="info" className="ml-2 align-middle">
            Staff
          </Badge>
        )}
      </p>
    </div>
    <div className="min-w-0 max-lg:order-1 max-lg:col-span-2">
      <a
        href={`mailto:${customer.email}`}
        className="inline-flex min-h-11 max-w-full items-center underline-offset-4 hover:underline"
      >
        <span className="truncate">{customer.email}</span>
      </a>
      {customer.mobileNo && <p className="type-small text-ink-soft">{customer.mobileNo}</p>}
    </div>
    <p className="type-small text-ink-soft max-lg:order-2 max-lg:col-span-2">
      Since {formatDate(customer.createdAt)}
    </p>
    <p className="text-right">
      {customer.orderCount ? (
        <Link
          href={routes.adminOrders({ search: customer.email })}
          className="inline-flex min-h-11 items-center"
        >
          <span className="link-stitch">
            {countText(customer.orderCount, "order")}
            <span className="sr-only">
              {" "}
              of {customer.firstName} {customer.lastName}
            </span>
          </span>
        </Link>
      ) : (
        <span className="text-ink-soft">No orders</span>
      )}
    </p>
  </li>
);
