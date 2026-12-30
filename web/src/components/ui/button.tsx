import { cva, type VariantProps } from "class-variance-authority";
import { LoaderCircle } from "lucide-react";
import { Slot } from "radix-ui";
import type { ComponentProps } from "react";
import { cn } from "@/lib/cn";

const buttonStyles = cva(
  "inline-flex shrink-0 items-center justify-center gap-2 rounded-sm font-semibold whitespace-nowrap transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-45 aria-busy:cursor-progress [&_svg]:size-[1.15em] [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        primary: "bg-indigo text-white enabled:hover:bg-indigo-deep [a&]:hover:bg-indigo-deep",
        accent: "bg-marigold text-ink enabled:hover:bg-white [a&]:hover:bg-white",
        secondary:
          "border border-ink bg-white text-ink enabled:hover:bg-ink enabled:hover:text-white [a&]:hover:bg-ink [a&]:hover:text-white",
        quiet: "text-ink enabled:hover:bg-mist [a&]:hover:bg-mist",
        danger: "bg-madder text-white enabled:hover:bg-ink",
      },
      size: {
        sm: "type-small h-9 px-3.5",
        md: "h-11 px-5",
        lg: "h-13 px-7",
        icon: "size-11 text-lg",
      },
    },
    defaultVariants: { variant: "primary", size: "md" },
  },
);

type ButtonProps = ComponentProps<"button"> &
  VariantProps<typeof buttonStyles> &
  (
    | {
        asChild?: false;
        /** Shows a spinner and blocks further clicks. */
        loading?: boolean;
      }
    | {
        /** Gives the button's look to its child, usually a link. A link cannot load or be disabled. */
        asChild: true;
        loading?: never;
        disabled?: never;
      }
  );

export function Button({
  className,
  variant,
  size,
  asChild,
  loading,
  disabled,
  children,
  ...props
}: ButtonProps) {
  const classes = cn(buttonStyles({ variant, size }), className);
  if (asChild) {
    return (
      <Slot.Root className={classes} {...props}>
        {children}
      </Slot.Root>
    );
  }
  return (
    <button
      type="button"
      className={classes}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...props}
    >
      {loading && <LoaderCircle aria-hidden className="animate-spin" />}
      {children}
    </button>
  );
}
