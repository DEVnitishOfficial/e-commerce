"use client";

import { RadioGroup } from "radix-ui";
import { useId } from "react";
import type { ProductSize } from "@/lib/api/types";
import { sizeLabel } from "@/lib/stock";

type SizePickerProps = {
  sizes: ProductSize[];
  value: string | undefined;
  onChange: (size: string) => void;
  error?: string;
};

export function SizePicker({ sizes, value, onChange, error }: SizePickerProps) {
  const errorId = useId();
  return (
    <>
      <RadioGroup.Root
        aria-label="Size"
        aria-describedby={error ? errorId : undefined}
        value={value ?? ""}
        onValueChange={onChange}
        className="flex flex-wrap gap-2"
      >
        {sizes.map(({ name, quantity }) => (
          <RadioGroup.Item
            key={name}
            value={name}
            disabled={quantity === 0}
            aria-label={quantity === 0 ? `${name}, sold out` : name}
            className="h-11 min-w-12 rounded-sm border border-line-strong px-3 font-semibold transition-colors hover:border-ink disabled:cursor-not-allowed disabled:border-line disabled:text-ink-soft disabled:line-through data-[state=checked]:border-ink data-[state=checked]:bg-ink data-[state=checked]:text-white"
          >
            {sizeLabel(name)}
          </RadioGroup.Item>
        ))}
      </RadioGroup.Root>
      {error && (
        <p id={errorId} role="alert" className="mt-2 type-small font-medium text-madder">
          {error}
        </p>
      )}
    </>
  );
}
