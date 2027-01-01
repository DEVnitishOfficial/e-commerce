import { TicketPercent } from "lucide-react";
import { getOffers } from "./api";
import { OfferText } from "./offers";

const SHOWN = 3;

/** On a product's page, before the customer decides. The product can be bought without it. */
export async function ProductOffers() {
  const offers = await getOffers().catch(() => []);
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
