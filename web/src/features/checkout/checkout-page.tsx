"use client";

import { BadgeIndianRupee } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Message } from "@/components/ui/message";
import { Skeleton } from "@/components/ui/skeleton";
import { useRequireLogin } from "@/features/account/use-require-login";
import type { User } from "@/features/account/user";
import type { Address } from "@/features/addresses/address";
import { useAddresses } from "@/features/addresses/use-addresses";
import { ItemLine } from "@/features/bag/item-line";
import { Summary, SummaryBar } from "@/features/bag/summary";
import { ApiError, errorMessage } from "@/lib/api/client";
import { routes } from "@/lib/routes";
import { AddressSection } from "./address-section";
import {
  newRequestKey,
  useCheckoutPreview,
  usePlaceOrder,
  type CheckoutPreview,
} from "./use-checkout";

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

function Checkout({ customer, addresses, preview }: CheckoutProps) {
  const router = useRouter();
  const placeOrder = usePlaceOrder();
  const [chosenId, setChosenId] = useState<string>();
  const [placing, setPlacing] = useState(false);
  const [problem, setProblem] = useState("");
  const [requestKey] = useState(newRequestKey);
  const form = useRef<HTMLDivElement>(null);

  // The list starts with the default address.
  const address = addresses.find(({ _id }) => _id === chosenId) ?? addresses[0];
  const [paymentMethod] = preview.paymentMethods;

  const place = async () => {
    if (form.current || !address || !paymentMethod) {
      setProblem("Save the delivery address first");
      form.current?.querySelector("input")?.focus();
      return;
    }
    setPlacing(true);
    setProblem("");
    try {
      const { _id } = await placeOrder({
        addressId: address._id,
        paymentMethod,
        expectedTotal: preview.totalDiscountedPrice,
        requestKey,
      });
      // The button keeps loading until the next page is there. Back must not lead to a finished checkout.
      router.replace(routes.orderPlaced(_id));
    } catch (error) {
      const isUnclear = error instanceof ApiError && (error.status === 0 || error.status >= 500);
      setProblem(
        isUnclear
          ? "We could not confirm your order. Please press the button again. You will never get two orders."
          : errorMessage(error),
      );
      setPlacing(false);
    }
  };

  if (!preview.items.length && !placing && !problem) {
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
      <Button size="lg" className="w-full" loading={placing} disabled={isBlocked} onClick={place}>
        Place order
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
              form={form}
            />
            <section aria-labelledby="payment" className="panel">
              <h2 id="payment" className="type-h3">
                Payment
              </h2>
              <div className="mt-3 flex gap-3">
                <BadgeIndianRupee aria-hidden className="mt-0.5 size-5 shrink-0 text-indigo" />
                <div>
                  <p className="font-semibold">Cash on delivery</p>
                  <p className="type-small text-ink-soft">Pay when your parcel reaches you.</p>
                </div>
              </div>
            </section>
            <section aria-labelledby="items" className="panel">
              <div className="flex items-baseline justify-between gap-4">
                <h2 id="items" className="type-h3">
                  Your items
                </h2>
                <Link href={routes.cart} className="type-small link-stitch">
                  Change bag
                </Link>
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
          <Summary totals={preview}>{action}</Summary>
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
