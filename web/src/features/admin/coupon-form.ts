import { z } from "zod";
import type { Offer, ShopCoupon } from "@/lib/api/types";
import "../../lib/zod-setup.ts";
import { readNumber } from "./product-form.ts";
import { today } from "./shipment-schema.ts";

/** What the form's inputs hold. Numbers are texts until they are checked, and empty means no limit. */
export type CouponForm = {
  code: string;
  kind: Offer["kind"];
  value: string;
  maxDiscount: string;
  minTotal: string;
  startsOn: string;
  endsOn: string;
  maxUses: string;
  maxUsesPerCustomer: string;
  isFirstOrderOnly: boolean;
  isPublic: boolean;
  isActive: boolean;
};

export const emptyCoupon = (): CouponForm => ({
  code: "",
  kind: "PERCENT",
  value: "",
  maxDiscount: "",
  minTotal: "",
  startsOn: today(),
  endsOn: "",
  maxUses: "",
  maxUsesPerCustomer: "1",
  isFirstOrderOnly: false,
  isPublic: true,
  isActive: true,
});

const text = (value: number | null) => (value === null ? "" : String(value));

export const toForm = (coupon: ShopCoupon): CouponForm => ({
  code: coupon.code,
  kind: coupon.kind,
  value: String(coupon.value),
  maxDiscount: text(coupon.maxDiscount),
  minTotal: text(coupon.minTotal || null),
  startsOn: coupon.startsOn,
  endsOn: coupon.endsOn ?? "",
  maxUses: text(coupon.maxUses),
  maxUsesPerCustomer: text(coupon.maxUsesPerCustomer),
  isFirstOrderOnly: coupon.isFirstOrderOnly,
  isPublic: coupon.isPublic,
  isActive: coupon.isActive,
});

const MAX_PERCENT = 90;
const MAX_RUPEES = 1_000_000;

const isWhole = (value: string, max: number) => {
  const number = readNumber(value);
  return number !== undefined && number >= 1 && number <= max;
};
/** Empty is allowed, and becomes null. */
const optional = (max: number, help: string, isAlsoFine = (value: string) => !value.trim()) =>
  z
    .string()
    .refine((value) => !value.trim() || isAlsoFine(value) || isWhole(value, max), help)
    .transform((value) => readNumber(value) ?? null);

const RUPEES_HELP = "Enter whole rupees, such as 500";

/** The same rules as in the API, so mistakes show beside their inputs. Gives what the API needs. */
export const couponSchema = z
  .object({
    code: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z0-9]{4,20}$/, "Use 4 to 20 letters and digits, without spaces"),
    kind: z.enum(["PERCENT", "AMOUNT"]),
    value: z.string(),
    // Checked below, because its input is hidden for an amount.
    maxDiscount: z.string(),
    minTotal: optional(10_000_000, RUPEES_HELP, (value) => readNumber(value) === 0),
    startsOn: z.iso.date("Choose a day"),
    endsOn: z.union([z.literal(""), z.iso.date("Choose a day")]).transform((day) => day || null),
    maxUses: optional(1_000_000, "Enter a whole number, such as 100"),
    maxUsesPerCustomer: optional(1000, "Enter a whole number, such as 1"),
    isFirstOrderOnly: z.boolean(),
    isPublic: z.boolean(),
    isActive: z.boolean(),
  })
  .transform(({ value, maxDiscount, minTotal, ...rest }, context) => {
    const problem = (input: keyof CouponForm, message: string) =>
      context.addIssue({ code: "custom", path: [input], message });
    const isPercent = rest.kind === "PERCENT";
    const number = readNumber(value) ?? 0;

    if (isPercent && !isWhole(value, MAX_PERCENT)) {
      problem("value", `Enter a whole number from 1 to ${MAX_PERCENT}`);
    }
    if (!isPercent && !isWhole(value, MAX_RUPEES)) problem("value", RUPEES_HELP);
    if (isPercent && maxDiscount.trim() && !isWhole(maxDiscount, MAX_RUPEES)) {
      problem("maxDiscount", RUPEES_HELP);
    }
    if (!isPercent && (minTotal ?? 0) <= number) {
      problem("minTotal", "Enter more than the discount, or an order could cost nothing");
    }
    if (rest.endsOn && rest.endsOn < rest.startsOn) {
      problem("endsOn", "Choose the first day or a later one");
    }
    return {
      ...rest,
      value: number,
      maxDiscount: isPercent ? (readNumber(maxDiscount) ?? null) : null,
      minTotal: minTotal ?? 0,
    };
  });

export type CheckedCoupon = z.output<typeof couponSchema>;

/** What customers will read, while it is still being typed. Undefined until the discount is known. */
export const previewOffer = (form: CouponForm): Offer | undefined => {
  const value = readNumber(form.value);
  if (!value) return undefined;
  return {
    code: form.code.trim().toUpperCase() || "CODE",
    kind: form.kind,
    value,
    maxDiscount: form.kind === "PERCENT" ? (readNumber(form.maxDiscount) ?? null) : null,
    minTotal: readNumber(form.minTotal) ?? 0,
    endsOn: form.endsOn || null,
    isFirstOrderOnly: form.isFirstOrderOnly,
  };
};

export const couponStates = {
  RUNNING: { label: "Running", tone: "success" },
  PLANNED: { label: "Planned", tone: "info" },
  PAUSED: { label: "Paused", tone: "warning" },
  ENDED: { label: "Ended", tone: "neutral" },
  USED_UP: { label: "Used up", tone: "neutral" },
} as const satisfies Record<ShopCoupon["state"], { label: string; tone: string }>;
