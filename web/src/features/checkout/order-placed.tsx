"use client";

import { Check, Clock, X } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Message } from "@/components/ui/message";
import { Skeleton } from "@/components/ui/skeleton";
import { useRequireLogin } from "@/features/account/use-require-login";
import { AddressText } from "@/features/addresses/address-text";
import { ItemLine } from "@/features/bag/item-line";
import { PaymentDue } from "@/features/payment/payment-due";
import { usePaymentProblem } from "@/features/payment/use-pay";
import { useOrder } from "@/features/orders/use-order";
import { ApiError } from "@/lib/api/client";
import { cn } from "@/lib/cn";
import { routes } from "@/lib/routes";
import { placedText } from "./placed-text";

/** The customer paid, but the connection broke before we knew. */
const confirming = {
  title: "We are confirming your payment",
  lead: "Please do not pay again. If the money left your account, this order is placed in a few minutes.",
  steps: [],
};

/** Shown after ordering. It loads the order, so it also works after a reload. */
export function OrderPlaced({ id }: { id: string }) {
  const user = useRequireLogin();
  const { isPaid } = usePaymentProblem(id);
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

  const isUnpaid = order.status === "PENDING";
  const { title, lead, steps } =
    isUnpaid && isPaid ? confirming : placedText(order, user.data?.firstName ?? "");
  const isCancelled = order.status === "CANCELLED";
  const Icon = isCancelled ? X : isUnpaid ? Clock : Check;

  return (
    <div className="mx-auto max-w-3xl space-y-3 lg:space-y-4">
      <div className="panel">
        <span
          className={cn(
            "grid size-12 place-items-center rounded-md",
            isCancelled
              ? "bg-madder-wash text-madder"
              : isUnpaid
                ? "bg-marigold-wash text-ink"
                : "bg-leaf-wash text-leaf",
          )}
        >
          <Icon aria-hidden className="size-7" />
        </span>
        <div role="status">
          <h1 className="mt-4 type-h1">{title}</h1>
          <p className="mt-2 type-lead">{lead}</p>
        </div>
        <p className="mt-3 text-ink-soft">
          Order number:{" "}
          <span className="font-semibold wrap-anywhere text-ink">{order.orderNumber}</span>
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          {isUnpaid ? (
            <>
              <PaymentDue order={order} />
              <Button asChild size="lg" variant="secondary">
                <Link href={routes.order(order._id)}>See or cancel this order</Link>
              </Button>
            </>
          ) : order.cancellation?.by === "SYSTEM" ? (
            <Button asChild size="lg">
              <Link href={routes.cart}>Go to your bag</Link>
            </Button>
          ) : (
            <>
              <Button asChild size="lg">
                <Link href={routes.order(order._id)}>Follow this order</Link>
              </Button>
              <Button asChild size="lg" variant="secondary">
                <Link href={routes.products()}>Keep shopping</Link>
              </Button>
            </>
          )}
        </div>
      </div>
      <div className={cn("grid gap-3 lg:gap-4", steps.length > 0 && "md:grid-cols-2")}>
        {steps.length > 0 && (
          <section aria-labelledby="next" className="panel">
            <h2 id="next" className="type-h3">
              What happens next
            </h2>
            <ol className="mt-4 space-y-4">
              {steps.map(({ title, text }, index) => (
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
        )}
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
      <Skeleton className="h-10 w-72 max-w-full" />
      <Skeleton className="h-6 w-80 max-w-full" />
      <Skeleton className="h-13 w-40" />
    </div>
    <div className="panel">
      <Skeleton className="h-40" />
    </div>
  </div>
);
