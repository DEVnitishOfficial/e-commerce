import { cva, type VariantProps } from "class-variance-authority";
import type { ComponentProps } from "react";
import { cn } from "@/lib/cn";

const badgeStyles = cva(
  "type-caption inline-flex items-center rounded-sm px-2 py-0.5 font-semibold",
  {
    variants: {
      tone: {
        neutral: "bg-mist text-ink",
        info: "bg-indigo-wash text-indigo",
        offer: "bg-marigold text-ink",
        success: "bg-leaf-wash text-leaf",
        warning: "bg-marigold-wash text-ink",
        danger: "bg-madder-wash text-madder",
      },
    },
    defaultVariants: { tone: "neutral" },
  },
);

export function Badge({
  tone,
  className,
  ...props
}: ComponentProps<"span"> & VariantProps<typeof badgeStyles>) {
  return <span className={cn(badgeStyles({ tone }), className)} {...props} />;
}
