import type { Return, ReturnReason, ReturnStatus } from "@/lib/api/types";
import { formatDate, formatPrice } from "../../lib/format.ts";

export const reasonText: Record<ReturnReason, string> = {
  WRONG_SIZE: "The size does not fit",
  DAMAGED: "It arrived damaged or does not work",
  WRONG_ITEM: "I got a different item",
  NOT_AS_SHOWN: "It looks different from the pictures",
  CHANGED_MIND: "I do not want it any more",
};

/** What the customer sees at the top of a return. */
export const returnBadge = {
  REQUESTED: { label: "Return requested", tone: "info" },
  APPROVED: { label: "Pickup arranged", tone: "info" },
  RECEIVED: { label: "Items received", tone: "info" },
  SHIPPED: { label: "Replacement on its way", tone: "info" },
  COMPLETED: { label: "Completed", tone: "success" },
  REJECTED: { label: "Not accepted", tone: "danger" },
  CANCELLED: { label: "Return cancelled", tone: "neutral" },
} as const satisfies Record<ReturnStatus, { label: string; tone: string }>;

type Progress = Pick<
  Return,
  "kind" | "status" | "statusHistory" | "pickup" | "refund" | "shipment" | "rejectedBecause"
>;

const dateOf = ({ statusHistory }: Progress, status: ReturnStatus) =>
  statusHistory.findLast((entry) => entry.status === status)?.at;

const whereTo = (upiId: string | null | undefined) => (upiId ? `to ${upiId}` : "the way you paid");

/** What happens now, in one or two sentences. */
export function returnText(found: Progress): string {
  const { status, pickup, refund, shipment } = found;
  const amount = refund ? formatPrice(refund.amount) : "";
  switch (status) {
    case "REQUESTED":
      return "We are checking your request. Please keep the items ready, with their tags.";
    case "APPROVED":
      return pickup
        ? `${pickup.courier} picks the items up on ${formatDate(pickup.on)}. Please have them packed.`
        : "A courier picks the items up.";
    case "RECEIVED":
      return refund
        ? `We have your items and are sending ${amount} back ${whereTo(refund.upiId)}.`
        : "We have your items and are packing the replacement.";
    case "SHIPPED":
      return shipment
        ? `Your replacement is expected by ${formatDate(shipment.expectedDelivery)}.`
        : "Your replacement is on its way.";
    case "COMPLETED": {
      if (!refund) return "Your replacement was delivered.";
      const on = refund.refundedAt ? ` on ${formatDate(refund.refundedAt)}` : "";
      const wait = refund.upiId ? "" : " Your bank can take up to 7 working days to show it.";
      return `We sent ${amount} back ${whereTo(refund.upiId)}${on}.${wait}`;
    }
    case "REJECTED":
      return `We could not accept this return. ${found.rejectedBecause ?? ""}`.trim();
    case "CANCELLED":
      return "You cancelled this return and keep the items.";
  }
}

const paths = {
  REFUND: [
    ["REQUESTED", "Return requested"],
    ["APPROVED", "Pickup arranged"],
    ["RECEIVED", "Items received"],
    ["COMPLETED", "Money sent back"],
  ],
  REPLACEMENT: [
    ["REQUESTED", "Replacement requested"],
    ["APPROVED", "Pickup arranged"],
    ["RECEIVED", "Items received"],
    ["SHIPPED", "Replacement sent"],
    ["COMPLETED", "Replacement delivered"],
  ],
} as const;

/** Every step, with those still ahead. A return that was not finished ends where it stopped. */
export function returnTimeline(found: Progress) {
  const steps = paths[found.kind].map(([status, title]) => {
    const at = dateOf(found, status);
    return { title, at, state: at ? ("done" as const) : ("ahead" as const) };
  });
  if (found.status !== "REJECTED" && found.status !== "CANCELLED") return steps;
  return [
    ...steps.filter(({ state }) => state === "done"),
    {
      title: returnBadge[found.status].label,
      at: dateOf(found, found.status),
      state: "cancelled" as const,
    },
  ];
}
