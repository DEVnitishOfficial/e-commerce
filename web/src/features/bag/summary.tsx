import type { ReactNode } from "react";
import type { Bag } from "@/lib/api/types";
import { cn } from "@/lib/cn";
import { formatPrice } from "@/lib/format";

type Totals = Pick<Bag, "totalItems" | "totalPrice" | "totalDiscountedPrice" | "discount"> & {
  coupon: { code: string; discount: number } | null;
};

export const itemCount = (count: number) => (count === 1 ? "1 item" : `${count} items`);

type SummaryProps = {
  totals: Totals;
  /** Where the customer chooses a coupon. */
  coupon: ReactNode;
  children: ReactNode;
};

/** The totals, and under them the main action of the page. */
export function Summary({ totals, coupon, children }: SummaryProps) {
  return (
    <section aria-labelledby="summary" className="panel lg:sticky lg:top-35">
      <h2 id="summary" className="type-h3">
        Order summary
      </h2>
      <div className="mt-4">{coupon}</div>
      <TotalLines totals={totals} className="mt-4" />
      <div className="mt-5 max-lg:hidden">{children}</div>
    </section>
  );
}

export const TotalLines = ({ totals, className }: { totals: Totals; className?: string }) => (
  <dl className={cn("space-y-2.5 tabular-nums", className)}>
    <Line
      label={`Price (${itemCount(totals.totalItems)})`}
      value={formatPrice(totals.totalPrice)}
    />
    {totals.discount > 0 && (
      <Line label="Discount" value={`−${formatPrice(totals.discount)}`} className="text-leaf" />
    )}
    {totals.coupon !== null && totals.coupon.discount > 0 && (
      <Line
        label={`Coupon ${totals.coupon.code}`}
        value={`−${formatPrice(totals.coupon.discount)}`}
        className="text-leaf"
      />
    )}
    <Line label="Delivery" value="Free" className="text-leaf" />
    <div className="flex justify-between gap-4 border-t border-line pt-3 text-lg font-bold">
      <dt>Total</dt>
      <dd>
        <span role="status">{formatPrice(totals.totalDiscountedPrice)}</span>
      </dd>
    </div>
  </dl>
);

type LineProps = { label: string; value: string; className?: string };

const Line = ({ label, value, className }: LineProps) => (
  <div className="flex justify-between gap-4">
    <dt className="text-ink-soft">{label}</dt>
    <dd className={className}>{value}</dd>
  </div>
);

/** On phones, the total and the main action stay in reach of the thumb. */
export const SummaryBar = ({ total, children }: { total: number; children: ReactNode }) => (
  <div className="sticky bottom-0 z-20 flex items-end gap-4 border-t border-line bg-white px-3 py-2.5 shadow-float lg:hidden">
    <p className="flex h-13 min-w-0 flex-1 flex-col justify-center tabular-nums">
      <span className="type-caption text-ink-soft">Total</span>
      <span className="text-lg leading-tight font-bold">{formatPrice(total)}</span>
    </p>
    <div className="flex-[1.4]">{children}</div>
  </div>
);
