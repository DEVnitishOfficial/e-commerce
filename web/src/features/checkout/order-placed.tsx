"use client";

import { Check } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Message } from "@/components/ui/message";
import { Skeleton } from "@/components/ui/skeleton";
import { useRequireLogin } from "@/features/account/use-require-login";
import { AddressText } from "@/features/addresses/address-text";
import { ItemLine } from "@/features/bag/item-line";
import { useOrder } from "@/features/orders/use-order";
import { ApiError } from "@/lib/api/client";
import { formatPrice } from "@/lib/format";
import { routes } from "@/lib/routes";

/** Shown after ordering. It loads the order, so it also works after a reload. */
export function OrderPlaced({ id }: { id: string }) {
  const user = useRequireLogin();
  const { data: order, isError, error, isFetching, refetch } = useOrder(id);

  if (!order && (isError || user.isError)) {
    const isMissing = error instanceof ApiError && error.status === 404;
    return (
      <Message
        heading="h1"
        className="bg-white"
        title={isMissing ? "We could not find this order" : "We could not load your order"}
        action={
          isMissing ? (
            <Button asChild>
              <Link href={routes.home}>Go to the home page</Link>
            </Button>
          ) : (
            <Button
              loading={isFetching || user.isFetching}
              onClick={() => void (user.data ? refetch() : user.refetch())}
            >
              Try again
            </Button>
          )
        }
      >
        {isMissing
          ? "It may belong to another account."
          : "Your order is safe. Check your connection and try again."}
      </Message>
    );
  }
  if (!order) return <OrderPlacedSkeleton />;

  const total = formatPrice(order.totalDiscountedPrice);
  const steps = [
    ["We check your order", "You will not have to do anything."],
    ["We send it", "You can cancel until then."],
    ["It arrives", `Please have ${total} in cash ready for the courier.`],
  ] as const;

  return (
    <div className="mx-auto max-w-3xl space-y-3 lg:space-y-4">
      <div className="panel">
        <span className="grid size-12 place-items-center rounded-md bg-leaf-wash text-leaf">
          <Check aria-hidden className="size-7" />
        </span>
        <h1 className="mt-4 type-h1">Thank you, {user.data?.firstName}</h1>
        <p className="mt-2 type-lead">
          Your order is placed. You pay <strong>{total}</strong> when it arrives.
        </p>
        <p className="mt-3 text-ink-soft">
          Order number: <span className="font-semibold wrap-anywhere text-ink">{order._id}</span>
        </p>
        <Button asChild size="lg" className="mt-6">
          <Link href={routes.products()}>Keep shopping</Link>
        </Button>
      </div>
      <div className="grid gap-3 md:grid-cols-2 lg:gap-4">
        <section aria-labelledby="next" className="panel">
          <h2 id="next" className="type-h3">
            What happens next
          </h2>
          <ol className="mt-4 space-y-4">
            {steps.map(([title, text], index) => (
              <li key={title} className="flex gap-3">
                <span
                  aria-hidden
                  className="grid size-7 shrink-0 place-items-center rounded-sm bg-indigo-wash type-small font-bold text-indigo"
                >
                  {index + 1}
                </span>
                <div>
                  <p className="font-semibold">{title}</p>
                  <p className="type-small text-ink-soft">{text}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>
        <section aria-labelledby="address" className="panel">
          <h2 id="address" className="type-h3">
            Delivery address
          </h2>
          <div className="mt-4">
            <AddressText address={order.shippingAddress} />
          </div>
        </section>
      </div>
      <section aria-labelledby="ordered" className="panel">
        <h2 id="ordered" className="type-h3">
          Your items
        </h2>
        <ul className="mt-2 divide-y divide-line">
          {order.items.map((item) => (
            <li key={item._id} className="py-4 last:pb-0">
              <ItemLine {...item} total={item.unitDiscountedPrice * item.quantity} />
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

export const OrderPlacedSkeleton = () => (
  <div role="status" className="mx-auto max-w-3xl space-y-3 lg:space-y-4">
    <span className="sr-only">Loading your order</span>
    <div className="space-y-4 panel">
      <Skeleton className="size-12" />
      <Skeleton className="h-10 w-72" />
      <Skeleton className="h-6 w-80" />
      <Skeleton className="h-13 w-40" />
    </div>
    <div className="panel">
      <Skeleton className="h-40" />
    </div>
  </div>
);
