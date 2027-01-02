"use client";

import { ChevronRight, TicketPercent, X } from "lucide-react";
import Link from "next/link";
import { Dialog } from "radix-ui";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Skeleton } from "@/components/ui/skeleton";
import { salePriceOf } from "@/features/bag/bag";
import { errorMessage } from "@/lib/api/client";
import type { Bag, BagOffer } from "@/lib/api/types";
import { cn } from "@/lib/cn";
import { formatPrice } from "@/lib/format";
import { routes } from "@/lib/routes";
import { couponProblem } from "./offer-text";
import { OfferText } from "./offers";
import { useBagOffers, useChangeCoupon } from "./use-coupons";

const openRow =
  "flex min-h-14 w-full items-center gap-3 rounded-sm border border-line-strong px-3 py-2 text-left transition-colors hover:border-ink";

const OpenRowContent = ({ hint }: { hint: string }) => (
  <>
    <TicketPercent aria-hidden className="size-5 shrink-0 text-indigo" />
    <span className="min-w-0 flex-1">
      <span className="block font-semibold">Use a coupon</span>
      <span className="block type-small wrap-anywhere text-ink-soft">{hint}</span>
    </span>
    <ChevronRight aria-hidden className="size-5 shrink-0 text-ink-soft" />
  </>
);

/** In the bag of a visitor. Some coupons depend on who is buying, so the login comes first. */
export const CouponLogin = () => (
  <Link href={routes.login(routes.cart, "bag")} className={openRow}>
    <OpenRowContent hint="Log in first" />
  </Link>
);

type CouponBoxProps = {
  bag: Pick<Bag, "totalPrice" | "discount" | "coupon">;
  /** When nothing may change any more, because the order was sent. */
  disabled?: boolean;
};

/** The coupon of the bag, or the way to one. Above the totals, in the bag and at checkout. */
export function CouponBox({ bag, disabled = false }: CouponBoxProps) {
  const { coupon } = bag;
  const salePrice = salePriceOf(bag);
  const change = useChangeCoupon();
  const offers = useBagOffers(salePrice, !coupon && !disabled);
  const [open, setOpen] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [problem, setProblem] = useState("");
  const box = useRef<HTMLDivElement>(null);

  // Next.js keeps this page in memory after leaving it. Nothing old may stay open in it.
  useEffect(
    () => () => {
      setOpen(false);
      setProblem("");
    },
    [],
  );

  const remove = async () => {
    setRemoving(true);
    setProblem("");
    try {
      await change(null);
      // The button that was pressed is gone. Continue from here, for keyboards and screen readers.
      box.current?.focus();
    } catch (error) {
      setProblem(errorMessage(error));
    } finally {
      setRemoving(false);
    }
  };

  const best = offers.data?.[0];
  const hint =
    best && best.discount > 0
      ? `Save ${formatPrice(best.discount)} with ${best.code}`
      : offers.data?.length
        ? "See the offers"
        : "Enter a code";
  const issue = coupon && couponProblem(coupon, salePrice);

  return (
    <div ref={box} tabIndex={-1} role="group" aria-label="Coupon" className="outline-none">
      {/* Around both, so it can close and pass on the focus when the coupon is already there. */}
      <Dialog.Root open={open} onOpenChange={setOpen}>
        {coupon ? (
          <div
            className={cn(
              "flex items-start gap-3 rounded-sm py-1.5 pr-1 pl-3",
              issue ? "bg-marigold-wash" : "bg-leaf-wash",
            )}
          >
            <TicketPercent
              aria-hidden
              className={cn("mt-2.5 size-5 shrink-0", !issue && "text-leaf")}
            />
            <div className="min-w-0 flex-1 py-1.5">
              <p className="font-bold tracking-wide wrap-anywhere">{coupon.code}</p>
              <p className={cn("type-small", !issue && "font-semibold text-leaf")}>
                {issue ?? `You save ${formatPrice(coupon.discount)}`}
              </p>
            </div>
            {!disabled && (
              <Button
                variant="quiet"
                className="px-3 enabled:hover:bg-white/60"
                loading={removing}
                onClick={() => void remove()}
              >
                Remove<span className="sr-only"> the coupon</span>
              </Button>
            )}
          </div>
        ) : (
          !disabled && (
            <Dialog.Trigger className={openRow}>
              <OpenRowContent hint={hint} />
            </Dialog.Trigger>
          )
        )}
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-40 animate-fade-in bg-ink/50" />
          <Dialog.Content
            aria-describedby={undefined}
            onCloseAutoFocus={(event) => {
              // After choosing one, the button that opened this is gone.
              event.preventDefault();
              const opener = box.current?.querySelector("button");
              (bag.coupon ? box.current : opener)?.focus();
            }}
            className="fixed inset-x-0 bottom-0 z-50 max-h-[90svh] animate-slide-up overflow-y-auto overscroll-contain bg-white sm:inset-x-auto sm:inset-y-0 sm:right-0 sm:max-h-none sm:w-96 sm:animate-slide-in-end"
          >
            <div className="flex h-15 items-center justify-between border-b border-line pr-2 pl-5">
              <Dialog.Title className="type-h3">Use a coupon</Dialog.Title>
              <Dialog.Close asChild>
                <Button variant="quiet" size="icon" aria-label="Close">
                  <X aria-hidden />
                </Button>
              </Dialog.Close>
            </div>
            <Choice
              offers={offers}
              apply={async (code) => {
                await change(code);
                setOpen(false);
              }}
            />
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
      <p role="alert" className="type-small font-medium text-madder not-empty:mt-2">
        {problem}
      </p>
    </div>
  );
}

type ChoiceProps = {
  offers: ReturnType<typeof useBagOffers>;
  /** Fails when the coupon is refused. */
  apply: (code: string) => Promise<void>;
};

/** A field for a code, and everything that can be used without knowing one. */
function Choice({ offers: { data, isError, isFetching, refetch }, apply }: ChoiceProps) {
  const [busy, setBusy] = useState("");
  const [problem, setProblem] = useState<{ code: string; text: string }>();
  const isOffered = data?.some(({ code }) => code === problem?.code);

  const use = async (code: string) => {
    setProblem(undefined);
    setBusy(code);
    try {
      await apply(code);
    } catch (error) {
      // The list loads again by itself, because a refused offer has changed.
      setProblem({ code, text: errorMessage(error) });
    } finally {
      setBusy("");
    }
  };

  return (
    <div className="p-5">
      <form
        method="post"
        noValidate
        className="flex items-start gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          if (busy) return;
          const input = event.currentTarget.elements.namedItem("code");
          if (!(input instanceof HTMLInputElement)) return;
          const code = input.value.trim().toUpperCase();
          if (code) void use(code);
          else setProblem({ code, text: "Enter a code" });
          input.focus();
        }}
      >
        <Field
          label="Coupon code"
          name="code"
          required
          maxLength={50}
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          error={isOffered ? undefined : problem?.text}
          className="min-w-0 flex-1 [&_input]:uppercase"
        />
        <Button
          type="submit"
          variant="secondary"
          className="mt-6.5 h-12"
          loading={Boolean(busy) && !data?.some(({ code }) => code === busy)}
          disabled={Boolean(busy)}
        >
          Apply
        </Button>
      </form>
      <h3 className="mt-7 type-h3">Offers for you</h3>
      {data ? (
        data.length ? (
          <ul className="divide-y divide-line">
            {data.map((offer) => (
              <li key={offer.code} className="py-4">
                <OfferRow
                  offer={offer}
                  loading={busy === offer.code}
                  disabled={Boolean(busy)}
                  onUse={() => void use(offer.code)}
                />
                <p role="alert" className="type-small font-medium text-madder not-empty:mt-2">
                  {problem?.code === offer.code && problem.text}
                </p>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-2 text-ink-soft">There are none right now.</p>
        )
      ) : isError ? (
        <div className="mt-3 space-y-3">
          <p>We could not load the offers.</p>
          <Button variant="secondary" size="sm" loading={isFetching} onClick={() => void refetch()}>
            Try again
          </Button>
        </div>
      ) : (
        <div role="status" className="mt-4 space-y-4">
          <span className="sr-only">Loading the offers</span>
          <Skeleton className="h-20" />
          <Skeleton className="h-20" />
        </div>
      )}
    </div>
  );
}

type OfferRowProps = {
  offer: BagOffer;
  loading: boolean;
  disabled: boolean;
  onUse: () => void;
};

const OfferRow = ({ offer, loading, disabled, onUse }: OfferRowProps) => (
  <>
    <div className="flex items-start justify-between gap-3">
      <OfferText offer={offer} />
      {offer.missing === 0 && (
        <Button variant="secondary" loading={loading} disabled={disabled} onClick={onUse}>
          Apply<span className="sr-only"> {offer.code}</span>
        </Button>
      )}
    </div>
    <p className={cn("mt-2 type-small", !offer.missing && "font-semibold text-leaf")}>
      {offer.missing
        ? `Add items worth ${formatPrice(offer.missing)} more to use it.`
        : `You save ${formatPrice(offer.discount)}`}
    </p>
  </>
);
