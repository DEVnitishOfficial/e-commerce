"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { SelectField } from "@/components/ui/field";
import { ApiError } from "@/lib/api/client";
import type { Order } from "./order";
import { useCancelOrder } from "./use-order";

const reasons = [
  "I ordered by mistake",
  "I want another size or colour",
  "I want another delivery address",
  "It takes too long",
  "I found a better price",
  "Another reason",
];

type CancelOrderProps = {
  order: Order;
  /** Runs when the question is answered. The text is there when the order could not be cancelled any more. */
  onDone: (problem?: string) => void;
  onOpenChange: (open: boolean) => void;
};

export function CancelOrder({ order, onDone, onOpenChange }: CancelOrderProps) {
  const cancel = useCancelOrder(order._id);
  const [reason, setReason] = useState("");

  return (
    <ConfirmDialog
      trigger={<Button variant="secondary">Cancel order</Button>}
      title={`Cancel order ${order.orderNumber}?`}
      confirmLabel="Cancel order"
      cancelLabel="Keep order"
      fields={
        <SelectField
          label="Why do you want to cancel?"
          value={reason}
          onChange={({ target }) => setReason(target.value)}
        >
          <option value="">Choose a reason</option>
          {reasons.map((text) => (
            <option key={text}>{text}</option>
          ))}
        </SelectField>
      }
      onOpenChange={onOpenChange}
      onConfirm={async () => {
        try {
          await cancel.mutateAsync(reason || undefined);
          onDone();
        } catch (error) {
          // The order has moved on. Asking again cannot help, so the page explains it.
          if (!(error instanceof ApiError && error.status === 409)) throw error;
          onDone(error.message);
        }
      }}
    >
      This cannot be undone. You have not paid anything yet, so there is nothing to refund.
    </ConfirmDialog>
  );
}
