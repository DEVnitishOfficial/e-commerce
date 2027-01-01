"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Field } from "@/components/ui/field";
import { FormAlert } from "@/components/ui/form-alert";
import { showApiError } from "@/features/account/form-errors";
import { errorMessage } from "@/lib/api/client";
import type { ShopReturn } from "@/lib/api/types";
import { formatDate, formatPrice } from "@/lib/format";
import { CourierField, ShipmentForm } from "./next-step";
import { refundSchema, today, pickupSchema } from "./shipment-schema";
import { restText } from "./shop-return";
import type { ReturnAction } from "./use-shop-returns";

export type ReturnStepProps = {
  found: ShopReturn;
  /** Does it and moves on. False when somebody else was faster. Fails only when trying again can help. */
  run: (action: ReturnAction) => Promise<boolean>;
};

/** The one thing that can happen to this return now. */
export function ReturnStep({ found, run }: ReturnStepProps) {
  switch (found.nextStep) {
    case "APPROVE":
      return (
        <PickupForm run={run} label="Approve and arrange pickup">
          Look at the reason and the items. When the return is fine, order a courier to pick them up
          and enter the day here. The customer sees it.
        </PickupForm>
      );
    case "RECEIVE":
      return <ReceiveStep found={found} run={run} />;
    case "REFUND":
      return <RefundForm found={found} run={run} />;
    case "SHIP":
      return (
        <ShipmentForm send={(body) => run({ name: "ship", body })}>
          Pack the replacement, give the parcel to the courier, and enter the details here. It was
          already taken out of your stock.
        </ShipmentForm>
      );
    case "DELIVER":
      return <DeliverStep found={found} run={run} />;
    default:
      return <p className="max-w-prose text-ink-soft">{restText(found)}</p>;
  }
}

type PickupFormProps = Pick<ReturnStepProps, "run"> & {
  label: string;
  children: string;
  onSaved?: () => void;
};

function PickupForm({ run, label, children, onSaved }: PickupFormProps) {
  const form = useForm({
    resolver: zodResolver(pickupSchema),
    defaultValues: { courier: "", pickupOn: "" },
  });
  const { errors, isSubmitting } = form.formState;
  const submit = form.handleSubmit(async (body) => {
    try {
      if (await run({ name: "approve", body })) onSaved?.();
    } catch (error) {
      showApiError(form, error);
    }
  });

  return (
    <form method="post" noValidate onSubmit={submit} className="max-w-2xl space-y-5">
      <p className="max-w-prose">{children}</p>
      <FormAlert>{errors.root?.message}</FormAlert>
      <div className="grid gap-5 sm:grid-cols-2">
        <Controller
          name="courier"
          control={form.control}
          render={({ field }) => <CourierField {...field} error={errors.courier?.message} />}
        />
        <Field
          label="Day of the pickup"
          type="date"
          required
          min={today()}
          error={errors.pickupOn?.message}
          {...form.register("pickupOn")}
        />
      </div>
      <Button type="submit" loading={isSubmitting}>
        {label}
      </Button>
    </form>
  );
}

function ReceiveStep({ found, run }: ReturnStepProps) {
  const [restock, setRestock] = useState<boolean>();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const [isChanging, setChanging] = useState(false);
  const { pickup, refund } = found;

  if (isChanging) {
    return (
      <div className="space-y-3">
        <PickupForm run={run} label="Save new pickup" onSaved={() => setChanging(false)}>
          For example when the courier did not meet the customer. The customer sees the new day.
        </PickupForm>
        <Button variant="quiet" className="-ml-3 px-3" onClick={() => setChanging(false)}>
          Keep the old day
        </Button>
      </div>
    );
  }
  const answers = [
    { value: true, text: "Yes, put them back into stock" },
    { value: false, text: "No, they are damaged or used" },
  ];
  return (
    <div className="max-w-2xl space-y-5">
      <p className="max-w-prose">
        {pickup && `${pickup.courier} picks the items up on ${formatDate(pickup.on)}. `}
        When you have them, check that they are complete.{" "}
        {refund?.method === "ONLINE" &&
          `After this, ${formatPrice(refund.amount)} goes back to the customer by itself.`}
      </p>
      <fieldset disabled={busy}>
        <legend className="type-small font-semibold">Can the items be sold again?</legend>
        <div className="mt-2 flex flex-wrap gap-x-8">
          {answers.map(({ value, text }) => (
            <label key={text} className="flex min-h-11 cursor-pointer items-center gap-3">
              <input
                type="radio"
                name="restock"
                checked={restock === value}
                onChange={() => {
                  setRestock(value);
                  setProblem("");
                }}
                className="size-5 accent-indigo"
              />
              {text}
            </label>
          ))}
        </div>
      </fieldset>
      <FormAlert>{problem}</FormAlert>
      <div className="flex flex-wrap gap-3">
        <Button
          loading={busy}
          onClick={async () => {
            if (restock === undefined) {
              setProblem("Say first whether the items can be sold again.");
              return;
            }
            setProblem("");
            setBusy(true);
            try {
              await run({ name: "receive", body: { restock } });
            } catch (error) {
              setProblem(errorMessage(error));
            } finally {
              setBusy(false);
            }
          }}
        >
          Items received
        </Button>
        <Button variant="secondary" disabled={busy} onClick={() => setChanging(true)}>
          Change pickup
        </Button>
      </div>
    </div>
  );
}

function RefundForm({ found, run }: ReturnStepProps) {
  const form = useForm({ resolver: zodResolver(refundSchema), defaultValues: { reference: "" } });
  const { errors, isSubmitting } = form.formState;
  const submit = form.handleSubmit(async (body) => {
    try {
      await run({ name: "refund", body });
    } catch (error) {
      showApiError(form, error);
    }
  });
  const { refund } = found;
  return (
    <form method="post" noValidate onSubmit={submit} className="max-w-2xl space-y-5">
      <p className="max-w-prose">
        This order was paid in cash. Send the money with your payment app, and enter the reference
        number (UTR) that the app shows.
      </p>
      {refund && (
        <dl className="flex flex-wrap gap-x-10 gap-y-3">
          <div>
            <dt className="type-small text-ink-soft">Amount</dt>
            <dd className="text-lg font-bold tabular-nums">{formatPrice(refund.amount)}</dd>
          </div>
          <div>
            <dt className="type-small text-ink-soft">To this UPI ID</dt>
            <dd className="text-lg font-bold wrap-anywhere select-all">{refund.upiId}</dd>
          </div>
        </dl>
      )}
      <FormAlert>{errors.root?.message}</FormAlert>
      <Field
        label="Reference number"
        required
        autoComplete="off"
        className="sm:max-w-xs"
        error={errors.reference?.message}
        {...form.register("reference")}
      />
      <Button type="submit" loading={isSubmitting}>
        Money was sent
      </Button>
    </form>
  );
}

const DeliverStep = ({ found, run }: ReturnStepProps) => (
  <div className="space-y-4">
    <p className="max-w-prose">Do this when the customer has the replacement.</p>
    <ConfirmDialog
      variant="primary"
      trigger={<Button>Mark as delivered</Button>}
      title={`Was the replacement for ${found.returnNumber} delivered?`}
      confirmLabel="Mark as delivered"
      cancelLabel="Not yet"
      onConfirm={() => run({ name: "deliver" })}
    >
      This cannot be undone.
    </ConfirmDialog>
  </div>
);
