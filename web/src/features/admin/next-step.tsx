"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState, type ComponentProps } from "react";
import { Controller, useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Field } from "@/components/ui/field";
import { FormAlert } from "@/components/ui/form-alert";
import { SuggestField } from "@/components/ui/suggest-field";
import { showApiError } from "@/features/account/form-errors";
import { errorMessage } from "@/lib/api/client";
import type { ShopOrder } from "@/lib/api/types";
import { formatPrice } from "@/lib/format";
import { shipmentSchema, today, type Shipment } from "./shipment-schema";
import type { OrderAction } from "./use-shop-orders";

export type StepProps = {
  order: ShopOrder;
  /** Does it and moves on. Fails only when trying again can help. */
  run: (action: OrderAction) => Promise<void>;
};

const nothingToDo: Partial<Record<ShopOrder["status"], string>> = {
  PENDING:
    "Nothing to do yet. The customer has about 15 minutes to pay. Then the order either appears under To confirm, or it ends and its items go back into stock.",
  DELIVERED: "Nothing to do. The customer has the parcel and can review the items.",
  CANCELLED: "Nothing to do. The order is cancelled and its items are back in stock.",
};

/** The one thing that can happen to this order now. */
export function NextStep({ order, run }: StepProps) {
  switch (order.nextStatus) {
    case "CONFIRMED":
      return (
        <SimpleStep run={run} action="confirmed" label="Confirm order">
          Check that you have the items and that the address is complete. The customer then sees
          that you are packing the order, and the invoice is made.
        </SimpleStep>
      );
    case "SHIPPED":
      return (
        <ShipmentForm send={(body) => run({ name: "ship", body })}>
          Pack the items with the printed invoice, give the parcel to the courier, and enter the
          details here. The customer sees them and can follow the parcel.
        </ShipmentForm>
      );
    case "OUT_FOR_DELIVERY":
      return (
        <SimpleStep run={run} action="out-for-delivery" label="Mark as out for delivery">
          Do this when the courier is bringing the parcel to the customer today.
        </SimpleStep>
      );
    case "DELIVERED":
      return <DeliveredStep order={order} run={run} />;
    default:
      return <p className="text-ink-soft">{nothingToDo[order.status]}</p>;
  }
}

type SimpleStepProps = Pick<StepProps, "run"> & {
  action: Exclude<OrderAction["name"], "ship" | "cancel">;
  label: string;
  children: string;
};

function SimpleStep({ run, action, label, children }: SimpleStepProps) {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  return (
    <div className="space-y-4">
      <p className="max-w-prose">{children}</p>
      <FormAlert>{problem}</FormAlert>
      <Button
        loading={busy}
        onClick={async () => {
          setProblem("");
          setBusy(true);
          try {
            await run({ name: action });
          } catch (error) {
            setProblem(errorMessage(error));
          } finally {
            setBusy(false);
          }
        }}
      >
        {label}
      </Button>
    </div>
  );
}

function DeliveredStep({ order, run }: StepProps) {
  const amount = formatPrice(order.totalDiscountedPrice);
  const isCash = order.paymentMethod === "COD";
  return (
    <div className="space-y-4">
      <p className="max-w-prose">
        {isCash
          ? `Do this when the customer has the parcel and the courier has collected ${amount} in cash.`
          : "Do this when the customer has the parcel. It is already paid, so the courier collects nothing."}
      </p>
      <ConfirmDialog
        variant="primary"
        trigger={<Button>Mark as delivered</Button>}
        title={`Was ${order.orderNumber} delivered?`}
        confirmLabel="Mark as delivered"
        cancelLabel="Not yet"
        onConfirm={() => run({ name: "deliver" })}
      >
        {isCash && `The order becomes paid, with ${amount} in cash. `}This cannot be undone.
      </ConfirmDialog>
    </div>
  );
}

const couriers = ["Blue Dart", "Delhivery", "DTDC", "Ekart", "India Post", "XpressBees"];

/** Any name can be typed. The usual ones are offered. */
export const CourierField = (
  props: Omit<ComponentProps<typeof SuggestField>, "label" | "suggestions" | "listLabel">,
) => (
  <SuggestField
    label="Courier"
    required
    suggestions={couriers}
    listLabel="Usual couriers"
    {...props}
  />
);

type ShipmentFormProps = { send: (shipment: Shipment) => Promise<unknown>; children: string };

/** The parcel's details, for an order or a replacement. */
export function ShipmentForm({ send, children }: ShipmentFormProps) {
  const form = useForm({
    resolver: zodResolver(shipmentSchema),
    defaultValues: { courier: "", trackingNumber: "", trackingUrl: "", expectedDelivery: "" },
  });
  const { errors, isSubmitting } = form.formState;

  const submit = form.handleSubmit(async (body) => {
    try {
      await send(body);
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
          label="Tracking number"
          required
          autoComplete="off"
          error={errors.trackingNumber?.message}
          {...form.register("trackingNumber")}
        />
        <Field
          label="Expected delivery"
          type="date"
          required
          min={today()}
          error={errors.expectedDelivery?.message}
          {...form.register("expectedDelivery")}
        />
        <Field
          label="Tracking link"
          type="url"
          inputMode="url"
          autoComplete="off"
          placeholder="https://"
          error={errors.trackingUrl?.message}
          {...form.register("trackingUrl")}
        />
      </div>
      <Button type="submit" loading={isSubmitting}>
        Mark as sent
      </Button>
    </form>
  );
}
