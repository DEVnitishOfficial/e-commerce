"use client";

import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import type { FilterValues } from "@/lib/api/types";
import { formatPrice } from "@/lib/format";
import type { ProductQuery } from "@/lib/routes";
import { capitalise, toggle } from "./filters";
import { Swatch } from "./swatch";
import { sizeLabel } from "@/lib/stock";

type FilterFieldsProps = {
  values: FilterValues;
  filters: ProductQuery;
  onChange: (change: ProductQuery) => void;
  /** On phones, prices count while typing, because one button applies everything. */
  instantPrice?: boolean;
};

const DISCOUNTS = [10, 20, 30, 40, 50];

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset className="border-t border-line py-4">
      <legend className="float-left mb-2 w-full font-semibold">{title}</legend>
      <div className="clear-both">{children}</div>
    </fieldset>
  );
}

const Count = ({ children }: { children: number }) => (
  <span className="type-caption text-ink-soft tabular-nums">
    {children}
    <span className="sr-only"> products</span>
  </span>
);

const row =
  "flex min-h-11 cursor-pointer items-center gap-2.5 rounded-sm type-small hover:bg-mist lg:min-h-8.5";
const box = "size-4.5 shrink-0 cursor-pointer accent-indigo";

/** Chosen values stay in the list even when no product has them, so they can be taken away again. */
const withChosen = (
  values: { name: string; count: number }[],
  chosen: string[] = [],
  format: (name: string) => string,
) => [
  ...values.map(({ name, count }) => ({ value: format(name), count })),
  ...chosen
    .filter((value) => !values.some(({ name }) => format(name) === value))
    .map((value) => ({ value, count: 0 })),
];

export function FilterFields({ values, filters, onChange, instantPrice }: FilterFieldsProps) {
  const colors = withChosen(values.colors, filters.color, (name) => name.toLowerCase());
  const sizes = withChosen(values.sizes, filters.size, (name) => name.toUpperCase());
  const discounts = DISCOUNTS.filter(
    (discount) => discount <= values.maxDiscount || discount === filters.minDiscount,
  );

  return (
    <>
      {(values.price || filters.minPrice || filters.maxPrice) && (
        <Group title="Price">
          <PriceFields
            // Shows the new values when a filter is removed elsewhere on the page.
            key={instantPrice ? "typing" : `${filters.minPrice}-${filters.maxPrice}`}
            range={values.price}
            filters={filters}
            onChange={onChange}
            instant={instantPrice}
          />
        </Group>
      )}

      {sizes.length > 0 && (
        <Group title="Size">
          <div className="flex flex-wrap gap-2">
            {sizes.map(({ value, count }) => (
              <label
                key={value}
                className="grid h-11 min-w-11 cursor-pointer place-items-center rounded-sm border border-line-strong px-2.5 type-small font-semibold transition-colors hover:border-ink has-checked:border-ink has-checked:bg-ink has-checked:text-white has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-indigo lg:h-9 lg:min-w-10"
              >
                <input
                  type="checkbox"
                  className="sr-only"
                  checked={filters.size?.includes(value) ?? false}
                  onChange={() => onChange({ size: toggle(filters.size, value) })}
                />
                <span>
                  {sizeLabel(value)}
                  <span className="sr-only">, {count} products</span>
                </span>
              </label>
            ))}
          </div>
        </Group>
      )}

      {colors.length > 0 && (
        <Group title="Colour">
          <div>
            {colors.map(({ value, count }) => (
              <label key={value} className={row}>
                <input
                  type="checkbox"
                  className={box}
                  checked={filters.color?.includes(value) ?? false}
                  onChange={() => onChange({ color: toggle(filters.color, value) })}
                />
                <Swatch color={value} />
                <span className="min-w-0 truncate">{capitalise(value)}</span>
                <Count>{count}</Count>
              </label>
            ))}
          </div>
        </Group>
      )}

      {discounts.length > 0 && (
        <Group title="Discount">
          {discounts.map((discount) => (
            <label key={discount} className={row}>
              <input
                type="checkbox"
                className={box}
                checked={filters.minDiscount === discount}
                onChange={(event) =>
                  onChange({ minDiscount: event.target.checked ? discount : undefined })
                }
              />
              {discount}% off or more
            </label>
          ))}
        </Group>
      )}

      <Group title="Availability">
        <label className={row}>
          <input
            type="checkbox"
            className={box}
            checked={filters.stock === "in_stock"}
            onChange={(event) => onChange({ stock: event.target.checked ? "in_stock" : undefined })}
          />
          In stock only
        </label>
      </Group>
    </>
  );
}

const toPrice = (value: FormDataEntryValue | null) => {
  // Accepts "2,000" and "₹2000" as well.
  const price = Math.round(Number(String(value ?? "").replace(/[₹,\s]/g, "")));
  return price >= 1 && price <= 10_000_000 ? price : undefined;
};

function PriceFields({
  range,
  filters,
  onChange,
  instant,
}: {
  range: FilterValues["price"];
  filters: ProductQuery;
  onChange: (change: ProductQuery) => void;
  instant?: boolean;
}) {
  const send = (form: HTMLFormElement) => {
    const data = new FormData(form);
    onChange({ minPrice: toPrice(data.get("min")), maxPrice: toPrice(data.get("max")) });
  };
  const inputs = [
    { name: "min", label: "Lowest price", value: filters.minPrice, hint: range?.min },
    { name: "max", label: "Highest price", value: filters.maxPrice, hint: range?.max },
  ];

  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        send(event.currentTarget);
      }}
      onChange={instant ? (event) => send(event.currentTarget) : undefined}
      className="flex items-center gap-2"
    >
      {inputs.map(({ name, label, value, hint }, index) => (
        <span key={name} className="contents">
          {index > 0 && <span className="type-small text-ink-soft">to</span>}
          <input
            name={name}
            type="text"
            inputMode="numeric"
            aria-label={`${label}, in rupees`}
            placeholder={hint === undefined ? undefined : formatPrice(hint)}
            defaultValue={value}
            className="h-11 w-full min-w-0 rounded-sm border border-line-strong px-2 tabular-nums placeholder:text-ink-soft hover:border-ink lg:h-10 lg:type-small"
          />
        </span>
      ))}
      {!instant && (
        <Button type="submit" variant="secondary" className="h-10 px-2.5">
          Go
        </Button>
      )}
    </form>
  );
}
