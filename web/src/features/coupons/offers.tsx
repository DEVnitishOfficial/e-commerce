import { TicketPercent } from "lucide-react";
import type { Offer } from "@/lib/api/types";
import { cn } from "@/lib/cn";
import { offerTerms, offerTitle } from "./offer-text";

/** A code looks like a ticket with a stitched edge. One tap selects all of it. */
export const CouponCode = ({ children, className }: { children: string; className?: string }) => (
  <span
    className={cn(
      "inline-block rounded-sm border border-dashed border-ink bg-marigold-wash px-2 py-0.5 type-small font-bold tracking-wide wrap-anywhere select-all",
      className,
    )}
  >
    {children}
  </span>
);

export const OfferText = ({ offer }: { offer: Offer }) => (
  <div className="min-w-0">
    <p className="font-semibold">{offerTitle(offer)}</p>
    <p className="type-small text-ink-soft">{offerTerms(offer)}</p>
    <p className="mt-1.5">
      <span className="sr-only">Code: </span>
      <CouponCode>{offer.code}</CouponCode>
    </p>
  </div>
);

const SHOWN = 3;

/** On a product's page, before the customer decides. */
export function ProductOffers({ offers }: { offers: Offer[] }) {
  if (!offers.length) return null;
  return (
    <section aria-labelledby="offers">
      <h2 id="offers" className="type-h3">
        Save more with a coupon
      </h2>
      <ul className="mt-3 space-y-4">
        {offers.slice(0, SHOWN).map((offer) => (
          <li key={offer.code} className="flex gap-3">
            <TicketPercent aria-hidden className="mt-0.5 size-5 shrink-0 text-indigo" />
            <OfferText offer={offer} />
          </li>
        ))}
      </ul>
      <p className="mt-3 type-small text-ink-soft">Choose one in your bag.</p>
    </section>
  );
}
