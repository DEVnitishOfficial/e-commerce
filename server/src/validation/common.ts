import { z } from "zod";

const name = z.string().trim().min(1, "is required").max(50, "must be at most 50 characters");
const mobileNo = z.string().trim().regex(/^\+?[0-9]{10,15}$/, "must be 10 to 15 digits");
// In small letters, so one id cannot be written in two ways.
const objectId = z.string().toLowerCase().regex(/^[0-9a-f]{24}$/, "must be a valid id");
// Sizes are always stored in capitals, so "m" and "M" are the same size.
const sizeName = z.string().trim().min(1).max(20).transform((value) => value.toUpperCase());

const productParams = z.object({ productId: objectId });

const paginationSchema = z.object({
  pageNumber: z.coerce.number().int().min(1).max(100000).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(10),
});

type PageRequest = z.infer<typeof paginationSchema>;

export type { PageRequest };
export { name, mobileNo, objectId, sizeName, productParams, paginationSchema };
