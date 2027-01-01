import { ExternalLink } from "lucide-react";
import type { ReactNode } from "react";
import type { Order } from "@/lib/api/types";

type SectionProps = {
  id: string;
  title: string;
  children: ReactNode;
  divided?: boolean;
  className?: string;
};

/** A titled part of an order's page. */
export const Section = ({ id, title, children, divided, className = "" }: SectionProps) => (
  <section
    aria-labelledby={id}
    className={`py-5 ${divided ? "border-t border-line" : ""} ${className}`}
  >
    <h2 id={id} className="mb-4 type-h3">
      {title}
    </h2>
    {children}
  </section>
);

type ShipmentProps = { shipment: NonNullable<Order["shipment"]> };

export const Shipment = ({ shipment }: ShipmentProps) => (
  <Section id="courier" title="Courier">
    <Tracking shipment={shipment} />
  </Section>
);

/** Who brings a parcel, and how to follow it. */
export const Tracking = ({ shipment }: ShipmentProps) => (
  <div>
    <p className="font-semibold">{shipment.courier}</p>
    <p>
      Tracking number: <span className="wrap-anywhere select-all">{shipment.trackingNumber}</span>
    </p>
    {shipment.trackingUrl && (
      <a
        href={shipment.trackingUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="mt-1 inline-flex min-h-11 items-center gap-1.5 link-stitch"
      >
        Track with the courier
        <ExternalLink aria-hidden className="size-4" />
        <span className="sr-only">(opens in a new tab)</span>
      </a>
    )}
  </div>
);
