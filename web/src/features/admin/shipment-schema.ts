import { z } from "zod";
import "../../lib/zod-setup.ts";

/** Today as "2027-01-31" in India, where the shop is. */
export const today = () => new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });

const isHttps = (text: string) => URL.canParse(text) && new URL(text).protocol === "https:";

const courier = z
  .string()
  .trim()
  .min(2, "Enter the courier's name")
  .max(60, "Use at most 60 characters");
const comingDay = z.iso
  .date("Choose a day")
  .refine((day) => day >= today(), "Choose today or a later day");
const numberHelp = "Use 4 to 40 letters, digits or dashes";

/** When a courier fetches the items of a return. */
export const pickupSchema = z.object({ courier, pickupOn: comingDay });

/** The number of the bank transfer, for money that the shop sends by hand. */
export const refundSchema = z.object({
  reference: z
    .string()
    .trim()
    .regex(/^[A-Za-z0-9-]{4,40}$/, numberHelp),
});

export const shipmentSchema = z.object({
  courier,
  trackingNumber: z
    .string()
    .trim()
    .regex(/^[A-Za-z0-9-]{4,40}$/, numberHelp),
  trackingUrl: z
    .string()
    .trim()
    .max(500, "Use at most 500 characters")
    .refine((text) => !text || isHttps(text), "Enter a link that starts with https://")
    .transform((text) => text || undefined),
  expectedDelivery: comingDay,
});

export type Shipment = z.output<typeof shipmentSchema>;
