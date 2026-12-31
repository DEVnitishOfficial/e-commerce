import { z } from "zod";
import "../../lib/zod-setup.ts";

export const reviewSchema = z.object({
  rating: z.number({ error: "Choose the number of stars" }).int().min(1).max(5),
  // Only the stars are required. An empty text removes the old one.
  review: z
    .string()
    .trim()
    .max(2000, "Use at most 2000 characters")
    .refine((text) => text.length === 0 || text.length >= 3, "Write at least 3 characters")
    .transform((text) => text || null),
});
