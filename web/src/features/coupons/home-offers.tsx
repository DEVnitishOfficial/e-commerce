import { connection } from "next/server";
import { Suspense } from "react";
import { TicketPercent } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { getOffers } from "./api";
import { OfferText } from "./offers";

const SHOWN = 3;

/** The newest coupons. Without one, the home page simply goes on. */
export const HomeOffers = () => (
  <Suspense
    fallback={
      <div className="panel">
        <Skeleton className="h-36 lg:h-24" />
      </div>
    }
  >
    <Offers />
  </Suspense>
);

async function Offers() {
  // Wait for a visitor, so building the site does not need a running API.
  await connection();
  const offers = await getOffers().catch(() => []);
  if (!offers.length) return null;
  return (
    <section aria-labelledby="home-offers" className="panel">
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-4">
        <h2 id="home-offers" className="type-h2">
          Save more with a coupon
        </h2>
        <p className="type-small text-ink-soft">Choose one in your bag</p>
      </div>
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 lg:gap-4">
        {offers.slice(0, SHOWN).map((offer) => (
          <li key={offer.code} className="flex items-start gap-3 rounded-md border border-line p-4">
            <span className="grid size-11 shrink-0 place-items-center rounded-md bg-marigold text-ink">
              <TicketPercent aria-hidden className="size-5.5" />
            </span>
            <OfferText offer={offer} />
          </li>
        ))}
      </ul>
    </section>
  );
}
