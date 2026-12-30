"use client";

import { RadioGroup } from "radix-ui";
import type { ProductSize } from "./types";

type SizePickerProps = {
  sizes: ProductSize[];
  value: string | undefined;
  onChange: (size: string) => void;
};

export function SizePicker({ sizes, value, onChange }: SizePickerProps) {
  return (
    <RadioGroup.Root
      aria-label="Size"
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
          {name}
        </RadioGroup.Item>
      ))}
    </RadioGroup.Root>
  );
}
