"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { SelectField } from "@/components/ui/field";
import { ApiError } from "@/lib/api/client";
import { formatPrice } from "@/lib/format";
import type { StepProps } from "./next-step";

// The customer reads these, so they are written for them.
const reasons = [
  "You asked us to cancel it",
  "An item is not available any more",
  "We could not reach you",
  "The address is not complete",
  "The parcel was not accepted",
  "The parcel was lost or damaged",
];

export function CancelByShop({ order, run }: StepProps) {
  const [reason, setReason] = useState("");

  return (
    <ConfirmDialog
      trigger={<Button variant="secondary">Cancel order</Button>}
      title={`Cancel order ${order.orderNumber}?`}
      confirmLabel="Cancel order"
      cancelLabel="Keep order"
      fields={
        <SelectField
          label="Reason"
          hint="The customer sees this reason."
          required
          value={reason}
          onChange={({ target }) => setReason(target.value)}
        >
          <option value="">Choose a reason</option>
          {reasons.map((text) => (
            <option key={text}>{text}</option>
          ))}
        </SelectField>
      }
      onConfirm={async () => {
        if (!reason) throw new ApiError(0, "Choose a reason first.");
        await run({ name: "cancel", body: { reason } });
      }}
    >
      This cannot be undone. The items go back into stock, and{" "}
      {order.paymentStatus === "PAID"
        ? `the customer gets ${formatPrice(order.totalDiscountedPrice)} back`
        : "there is nothing to refund"}
      .
    </ConfirmDialog>
  );
}
