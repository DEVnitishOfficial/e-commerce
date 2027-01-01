import { z } from "zod";
import { mobileNo, name } from "./common.ts";

const place = z.string().trim().min(2, "must be at least 2 characters").max(60);

const fields = {
  firstName: name,
  lastName: name,
  streetAddress: z.string().trim().min(5, "must be at least 5 characters").max(200),
  city: place,
  state: place,
  // Text, not a number: it is a label, and nobody calculates with it.
  zipCode: z.string().trim().regex(/^[1-9][0-9]{5}$/, "must be a 6-digit PIN code"),
  mobile: mobileNo,
};

const ADDRESS_FIELDS = Object.keys(fields) as (keyof typeof fields)[];

const createAddressSchema = z.object({ ...fields, isDefault: z.boolean().optional() });

const updateAddressSchema = z
  .strictObject({
    ...fields,
    isDefault: z.literal(true, "can only be true. To change it, make another address the default"),
  })
  .partial()
  .refine((value) => Object.keys(value).length > 0, "Send at least one field to update");

export { ADDRESS_FIELDS, createAddressSchema, updateAddressSchema };

export type NewAddress = z.infer<typeof createAddressSchema>;
export type AddressChanges = z.infer<typeof updateAddressSchema>;
