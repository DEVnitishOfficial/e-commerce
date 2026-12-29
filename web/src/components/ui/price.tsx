import { cn } from "@/lib/cn";
import { formatPrice } from "@/lib/format";

type PriceProps = { price: number; discountedPrice: number; className?: string };

export function Price({ price, discountedPrice, className }: PriceProps) {
  const reduced = discountedPrice < price;
  return (
    <p className={cn("flex flex-wrap items-baseline gap-x-2 tabular-nums", className)}>
      <span className={cn("font-semibold", reduced && "text-madder")}>
        {reduced && <span className="sr-only">Sale price </span>}
        {formatPrice(discountedPrice)}
      </span>
      {reduced && (
        <s className="type-small text-ink-soft">
          <span className="sr-only">Was </span>
          {formatPrice(price)}
        </s>
      )}
    </p>
  );
}
