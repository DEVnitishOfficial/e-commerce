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
