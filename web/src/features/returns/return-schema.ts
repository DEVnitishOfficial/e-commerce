import { z } from "zod";
import "../../lib/zod-setup.ts";
import type { ReturnKind, ReturnReason } from "@/lib/api/types";
import { reasonText } from "./return-text.ts";

const isReason = (value: string): value is ReturnReason => Object.hasOwn(reasonText, value);
const isKind = (value: string): value is ReturnKind =>
  value === "REFUND" || value === "REPLACEMENT";

/** The form, turned into what the API needs. An order that was paid in cash needs a UPI id for the money. */
export const returnSchema = (needsUpi: boolean) =>
  z
    .object({
      /** How many of each item. The keys are the ids of the order's items. */
      pieces: z.record(z.string(), z.coerce.number<string>().int().min(0)),
      newSizes: z.record(z.string(), z.string()),
      reason: z.string().refine(isReason, "Choose a reason"),
      kind: z.string().refine(isKind, "Choose what you would like"),
      note: z.string().trim().max(500, "Use at most 500 characters"),
      upiId: z.string().trim(),
    })
    .superRefine(({ pieces, newSizes, kind, upiId }, context) => {
      const problem = (path: string[], message: string) =>
        context.addIssue({ code: "custom", path, message });
      const chosen = Object.keys(pieces).filter((id) => pieces[id]);
      if (!chosen.length) problem(["pieces", "root"], "Choose at least one item");
      if (kind === "REPLACEMENT") {
        for (const id of chosen) if (!newSizes[id]) problem(["newSizes", id], "Choose a size");
      }
      const isUpi = /^[A-Za-z0-9._-]{2,64}@[A-Za-z][A-Za-z0-9]{1,31}$/.test(upiId);
      if (kind === "REFUND" && needsUpi && !isUpi) {
        problem(["upiId"], "Enter your UPI ID, such as name@okbank");
      }
    })
    .transform(({ pieces, newSizes, reason, kind, note, upiId }) => ({
      kind,
      reason,
      note: note || undefined,
      upiId: kind === "REFUND" && needsUpi ? upiId : undefined,
      items: Object.entries(pieces)
        .filter(([, quantity]) => quantity)
        .map(([itemId, quantity]) => ({
          itemId,
          quantity,
          newSize: kind === "REPLACEMENT" ? newSizes[itemId] : undefined,
        })),
    }));

export type ReturnForm = z.input<ReturnType<typeof returnSchema>>;
export type NewReturn = z.output<ReturnType<typeof returnSchema>>;
