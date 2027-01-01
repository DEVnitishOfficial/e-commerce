"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { SelectField } from "@/components/ui/field";
import { ApiError } from "@/lib/api/client";
import type { ReturnStepProps } from "./return-step";

// The customer reads these, so they are written for them.
const reasons = [
  "The items were used, or their tags are missing.",
  "The items that came back are not the ones we sent.",
  "The courier could not pick the items up.",
  "We could not find the problem that you described.",
  "This product cannot be returned for hygiene reasons.",
];

export function RejectReturn({ found, run }: ReturnStepProps) {
  const [reason, setReason] = useState("");

  return (
    <ConfirmDialog
      trigger={<Button variant="secondary">Reject return</Button>}
      title={`Reject return ${found.returnNumber}?`}
      confirmLabel="Reject return"
      cancelLabel="Go back"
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
        await run({ name: "reject", body: { reason } });
      }}
    >
      This cannot be undone, and the customer cannot ask again for these items.
    </ConfirmDialog>
  );
}
