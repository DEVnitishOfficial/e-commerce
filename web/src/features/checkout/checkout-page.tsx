"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Message } from "@/components/ui/message";
import { Skeleton } from "@/components/ui/skeleton";
import { PaymentMethods } from "@/features/payment/payment-method";
import { loadPaymentWindow } from "@/features/payment/payment-window";
import { usePay } from "@/features/payment/use-pay";
import { useRequireLogin } from "@/features/account/use-require-login";
import { useAddresses } from "@/features/addresses/use-addresses";
import { ItemLine } from "@/features/bag/item-line";
import { Summary, SummaryBar } from "@/features/bag/summary";
import { FailedJoin } from "@/features/bag/failed-join";
import { useFailedJoin, useIsBagBusy } from "@/features/bag/use-bag";
import { CouponBox } from "@/features/coupons/coupon-box";
import { ApiError, errorMessage } from "@/lib/api/client";
import type { Address, CheckoutPreview, PaymentMethod, User } from "@/lib/api/types";
import { formatPrice } from "@/lib/format";
import { randomKey } from "@/lib/random-key";
import { routes } from "@/lib/routes";
import { AddressSection } from "./address-section";
import { useCheckoutPreview, usePlaceOrder, type Purchase } from "./use-checkout";

const page = "page-gutter flex-1 py-3 lg:py-4";
const frame = "grid grid-cols-1 items-start gap-3 lg:grid-cols-[minmax(0,1fr)_22rem] lg:gap-4";

export function CheckoutPage() {
  // Next.js keeps this page in memory after leaving it. Each visit must start with new prices.
  const [visit, setVisit] = useState(0);
  useEffect(() => () => setVisit((last) => last + 1), []);
  return <CheckoutVisit key={visit} visit={visit} />;
}

function CheckoutVisit({ visit }: { visit: number }) {
  const user = useRequireLogin();
  const addresses = useAddresses();
  const preview = useCheckoutPreview(visit);
  const { hasFailed: isIncomplete } = useFailedJoin();

  // Without this, the order would leave out what was chosen before the login, and nobody would notice.
  if (user.data && isIncomplete) {
    return (
      <div className={page}>
        <h1 className="mb-3 type-h2">Checkout</h1>
        <FailedJoin />
      </div>
    );
  }

  if (user.data && addresses.data && preview.data) {
    return <Checkout customer={user.data} addresses={addresses.data} preview={preview.data} />;
  }

  // Load again only what is missing.
  const missing = !user.data ? [user] : [addresses, preview].filter(({ data }) => !data);
  if (missing.some(({ isError }) => isError)) {
    return (
      <div className={page}>
        <Message
          heading="h1"
          className="bg-white"
          title="We could not load the checkout"
          action={
            <Button
              loading={missing.some(({ isFetching }) => isFetching)}
              onClick={() => missing.forEach(({ refetch }) => void refetch())}
            >
              Try again
            </Button>
          }
        >
          Check your connection. Everything in your bag is safe, and nothing was ordered.
        </Message>
      </div>
    );
  }
  return (
    <div className={page}>
      <CheckoutSkeleton />
    </div>
  );
}

type CheckoutProps = { customer: User; addresses: Address[]; preview: CheckoutPreview };

/** An order that was sent, with everything the customer saw then. */
type Sent = Pick<CheckoutProps, "addresses" | "preview"> & { purchase: Purchase };

function Checkout({ customer, ...latest }: CheckoutProps) {
  const router = useRouter();
  const placeOrder = usePlaceOrder();
  const pay = usePay();
  // The total changes together with the coupon. Nobody may order with the old one.
  const isBagBusy = useIsBagBusy();
  const [chosenId, setChosenId] = useState<string>();
  const [chosenMethod, setChosenMethod] = useState<PaymentMethod>();
  const [placing, setPlacing] = useState(false);
  const [problem, setProblem] = useState("");
  const [requestKey] = useState(randomKey);
  // Stays until we know what happened to the order. Until then it may exist, so the page keeps
  // showing it, and trying again sends exactly the same.
  const [sent, setSent] = useState<Sent>();
  const form = useRef<HTMLDivElement>(null);

  const { addresses, preview } = sent ?? latest;
  // The list starts with the default address. A chosen address that is gone is never replaced by another.
  const address = chosenId ? addresses.find(({ _id }) => _id === chosenId) : addresses[0];
  const paymentMethod =
    sent?.purchase.paymentMethod ??
    preview.paymentMethods.find((method) => method === chosenMethod) ??
    preview.paymentMethods[0];
  const isOnline = paymentMethod === "ONLINE";

  useEffect(() => {
    // Ready before the button is pressed. When this fails, paying tries again.
    if (isOnline) loadPaymentWindow().catch(() => undefined);
  }, [isOnline]);

  const place = async () => {
    if (form.current) {
      setProblem(
        addresses.length ? "Save or cancel the address first" : "Save the delivery address first",
      );
      form.current.querySelector("input")?.focus();
      return;
    }
    if (!address || !paymentMethod) {
      setProblem("Choose a delivery address first");
      return;
    }
    const purchase = sent?.purchase ?? {
      addressId: address._id,
      paymentMethod,
      expectedTotal: preview.totalDiscountedPrice,
      expectedItems: preview.items.map(({ product, size, quantity }) => ({
        productId: product._id,
        size,
        quantity,
      })),
      expectedAddress: address,
      requestKey,
    };
    setChosenId(purchase.addressId);
    setSent({ addresses, preview, purchase });
    setPlacing(true);
    setProblem("");
    try {
      const order = await placeOrder(purchase);
      // The order exists now. Whatever happens to the payment, the next page shows it and can try again.
      if (order.status === "PENDING") await pay(order, customer);
      // The button keeps loading until the next page is there. Back must not lead to a finished checkout.
      router.replace(routes.orderPlaced(order._id));
    } catch (error) {
      const status = error instanceof ApiError ? error.status : 0;
      const isRefused = status >= 400 && status < 500;
      // The API looks for an earlier try before it gives one of these answers. Any other refusal, such as
      // "too many requests", says nothing about a try that was already unclear.
      const isAboutOrder = [400, 404, 409].includes(status);
      const isUnclear = sent ? !isAboutOrder : !isRefused;
      if (!isUnclear) setSent(undefined);
      setProblem(
        isUnclear
          ? "We could not confirm your order. Please press the button again. You will never get two orders."
          : errorMessage(error),
      );
      setPlacing(false);
    }
  };

  if (!preview.items.length && !problem) {
    return (
      <div className={page}>
        <Message
          heading="h1"
          className="bg-white"
          title="Your bag is empty"
          action={
            <Button asChild>
              <Link href={routes.products()}>Start shopping</Link>
            </Button>
          }
        >
          Add something first, and then come back to check out.
        </Message>
      </div>
    );
  }

  const isBlocked = preview.items.some(({ issue }) => issue);
  const action = (
    <>
      <p role="alert" className="type-small font-medium text-madder not-empty:mb-3">
        {problem}
      </p>
      <Button
        size="lg"
        className="w-full"
        loading={placing}
        disabled={isBlocked || isBagBusy}
        onClick={place}
      >
        {isOnline ? `Pay ${formatPrice(preview.totalDiscountedPrice)}` : "Place order"}
      </Button>
    </>
  );

  return (
    <>
      <div className={page}>
        <h1 className="mb-3 type-h2 lg:mb-4">Checkout</h1>
        <div className={frame}>
          <div className="space-y-3 lg:space-y-4">
            <AddressSection
              customer={customer}
              addresses={addresses}
              chosen={address}
              onChoose={(id) => {
                setChosenId(id);
                setProblem("");
              }}
              disabled={Boolean(sent)}
              form={form}
            />
            <PaymentMethods
              methods={preview.paymentMethods}
              chosen={paymentMethod}
              onChoose={setChosenMethod}
              disabled={Boolean(sent)}
            />
            <section aria-labelledby="items" className="panel">
              <div className="flex items-baseline justify-between gap-4">
                <h2 id="items" className="type-h3">
                  Your items
                </h2>
                {!sent && (
                  <Link href={routes.cart} className="type-small link-stitch">
                    Change bag
                  </Link>
                )}
              </div>
              {isBlocked && (
                <p className="mt-3 rounded-sm bg-madder-wash px-4 py-3 type-small font-medium text-madder">
                  Some items cannot be bought right now. Change them in your bag to continue.
                </p>
              )}
              <ul className="mt-2 divide-y divide-line">
                {preview.items.map((item) => (
                  <li key={item._id} className="py-4 last:pb-0">
                    <ItemLine
                      imageUrl={item.product.title && item.product.imageUrl}
                      title={item.product.title ?? "A product we no longer sell"}
                      size={item.size}
                      quantity={item.quantity}
                      total={item.discountedPrice}
                    />
                  </li>
                ))}
              </ul>
            </section>
          </div>
          <Summary totals={preview} coupon={<CouponBox bag={preview} disabled={Boolean(sent)} />}>
            {action}
          </Summary>
        </div>
      </div>
      <SummaryBar total={preview.totalDiscountedPrice}>{action}</SummaryBar>
    </>
  );
}

const CheckoutSkeleton = () => (
  <div role="status">
    <span className="sr-only">Loading the checkout</span>
    <Skeleton className="mb-4 h-8 w-40 bg-line" />
    <div className={frame}>
      <div className="space-y-3 lg:space-y-4">
        {["h-44", "h-14", "h-32"].map((height) => (
          <div key={height} className="space-y-4 panel">
            <Skeleton className="h-6 w-40" />
            <Skeleton className={height} />
          </div>
        ))}
      </div>
      <div className="space-y-4 panel">
        <Skeleton className="h-6 w-36" />
        <Skeleton className="h-28" />
        <Skeleton className="h-13" />
      </div>
    </div>
  </div>
);
