import { z } from "zod";
import "../../lib/zod-setup.ts";
import { mobileNo, name } from "../account/schemas.ts";

// These rules repeat server/src/validation/address.schema.js.
export const addressSchema = z.object({
  firstName: name("first name"),
  lastName: name("last name"),
  mobile: mobileNo.refine((value) => value !== "", "Enter a mobile number for the delivery"),
  // Often written as "560 001".
  zipCode: z
    .string()
    .transform((value) => value.replace(/\s/g, ""))
    .refine((value) => /^[1-9][0-9]{5}$/.test(value), "Enter a 6-digit PIN code"),
  streetAddress: z
    .string()
    .trim()
    .min(5, "Enter the house number and street")
    .max(200, "Use at most 200 characters"),
  city: z.string().trim().min(2, "Enter the city or town").max(60, "Use at most 60 characters"),
  state: z.string().min(1, "Choose a state"),
  isDefault: z.boolean(),
});
