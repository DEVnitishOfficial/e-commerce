"use client";

import Link from "next/link";
import { useId } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Price } from "@/components/ui/price";
import type { BagItem } from "@/lib/api/types";
import { formatPrice } from "@/lib/format";
import { routes } from "@/lib/routes";
import { LOW_STOCK, sizeText } from "@/lib/stock";
import { ItemPhoto } from "./item-photo";

type BagItemRowProps = {
  item: BagItem;
  /** Why the last change to this item did not work. */
  problem: string | undefined;
  /** It is on its way to the wishlist. Nothing else can be done with it until that is settled. */
  isMoving: boolean;
  onChange: (quantity: number) => void;
  onRemove: () => void;
  /** Not for visitors, who have no wishlist. */
  onMove?: () => void;
};

export function BagItemRow({
  item,
  problem,
  isMoving,
  onChange,
  onRemove,
  onMove,
}: BagItemRowProps) {
  const { product, size, quantity, maxQuantity, issue } = item;
  const known = product.title !== undefined;
  const title = known ? product.title : "A product we no longer sell";
  const canBuySome = maxQuantity > 0;

  return (
    <div className="flex gap-3 sm:gap-5">
      <ItemPhoto src={known ? product.imageUrl : undefined} className="w-22 self-start sm:w-28" />
      <div className="min-w-0 flex-1">
        <div className="flex justify-between gap-x-6 max-sm:flex-col">
          <div className="min-w-0">
            <p className="line-clamp-2 font-semibold wrap-anywhere">
              {issue === "UNAVAILABLE" ? (
                title
              ) : (
                <Link href={routes.product(product._id)} className="hover:underline">
                  {title}
                </Link>
              )}
            </p>
            <p className="mt-0.5 type-small text-ink-soft">
              {known && `${product.brand}, ${product.color}. `}
              {sizeText(size)}
            </p>
          </div>
          {known && !issue && (
            <div className="shrink-0 max-sm:mt-1 sm:text-right">
              <Price
                price={item.price}
                discountedPrice={item.discountedPrice}
                className="sm:justify-end"
              />
              {quantity > 1 && (
                <p className="type-small text-ink-soft tabular-nums">
                  {formatPrice(product.discountedPrice)} each
                </p>
              )}
            </div>
          )}
        </div>
        <Notices item={item} />
        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">
          {canBuySome && (
            <QuantitySelect
              title={title}
              quantity={quantity}
              max={maxQuantity}
              disabled={isMoving}
              onChange={onChange}
            />
          )}
          <div className="-ml-3 flex flex-wrap">
            <Button variant="quiet" className="px-3" disabled={isMoving} onClick={onRemove}>
              Remove <span className="sr-only">{title}</span>
            </Button>
            {onMove && issue !== "UNAVAILABLE" && (
              <Button variant="quiet" className="px-3" loading={isMoving} onClick={onMove}>
                Move to wishlist <span className="sr-only">{title}</span>
              </Button>
            )}
          </div>
        </div>
        <p role="alert" className="type-small font-medium text-madder">
          {problem}
        </p>
      </div>
    </div>
  );
}

function Notices({
  item: { product, quantity, maxQuantity, previousPrice, issue },
}: {
  item: BagItem;
}) {
  if (issue) {
    const text = {
      UNAVAILABLE: "No longer sold",
      OUT_OF_STOCK: "Sold out in this size",
      NOT_ENOUGH_STOCK: `Only ${maxQuantity} left. Choose a lower quantity`,
    }[issue];
    return (
      <Badge tone="danger" className="mt-2">
        {text}
      </Badge>
    );
  }
  const price = product.title === undefined ? 0 : product.discountedPrice;
  return (
    <>
      {previousPrice !== null && previousPrice !== price && (
        <Badge tone={price > previousPrice ? "warning" : "success"} className="mt-2 mr-2">
          The price went {price > previousPrice ? "up" : "down"} from {formatPrice(previousPrice)}{" "}
          to {formatPrice(price)}
        </Badge>
      )}
      {maxQuantity <= LOW_STOCK && quantity <= maxQuantity && (
        <p className="mt-1 type-small font-semibold text-madder">Only {maxQuantity} left</p>
      )}
    </>
  );
}

type QuantitySelectProps = {
  title: string;
  quantity: number;
  max: number;
  disabled: boolean;
  onChange: (quantity: number) => void;
};

function QuantitySelect({ title, quantity, max, disabled, onChange }: QuantitySelectProps) {
  const id = useId();
  return (
    <div className="flex items-center gap-2">
      <label htmlFor={id} className="type-small text-ink-soft">
        Quantity <span className="sr-only">of {title}</span>
      </label>
      <select
        id={id}
        value={quantity}
        disabled={disabled}
        onChange={(event) => onChange(Number(event.target.value))}
        className="h-11 cursor-pointer rounded-sm border border-line-strong bg-white px-3 font-semibold tabular-nums hover:border-ink"
      >
        {Array.from({ length: max }, (_, index) => (
          <option key={index}>{index + 1}</option>
        ))}
        {/* More than we have. It is shown, because it is what the customer chose. */}
        {quantity > max && <option disabled>{quantity}</option>}
      </select>
    </div>
  );
}
