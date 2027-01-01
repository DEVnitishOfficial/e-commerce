"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { BadgeIndianRupee, RefreshCw, type LucideIcon } from "lucide-react";
import { useState, type ComponentProps } from "react";
import { useForm, useWatch } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Field, SelectField, TextAreaField } from "@/components/ui/field";
import { FormAlert } from "@/components/ui/form-alert";
import { showApiError } from "@/features/account/form-errors";
import { ItemPhoto } from "@/features/bag/item-photo";
import { newRequestKey } from "@/features/checkout/use-checkout";
import { reloadOrders } from "@/features/orders/use-order";
import { ApiError } from "@/lib/api/client";
import type { Order, OrderItem, ReturnOptions } from "@/lib/api/types";
import { formatPrice } from "@/lib/format";
import { sizeLabel, sizeText } from "@/lib/stock";
import { useQueryClient } from "@tanstack/react-query";
import { returnSchema } from "./return-schema";
import { reasonText } from "./return-text";
import { useAddReturn, useRefundAmount } from "./use-returns";

type ReturnFieldsProps = {
  order: Order;
  /** Those that can still be returned. */
  items: OrderItem[];
  options: ReturnOptions;
  onDone: () => void;
};

const each = (items: OrderItem[], value: (item: OrderItem) => string) =>
  Object.fromEntries(items.map((item) => [item._id, value(item)]));

export function ReturnFields({ order, items, options, onDone }: ReturnFieldsProps) {
  const needsUpi = options.refundMethod === "UPI";
  const queries = useQueryClient();
  const add = useAddReturn(order._id);
  // What was sent last. Trying the same again keeps its key, so it can never make a second return.
  const [sent, setSent] = useState({ text: "", requestKey: "" });
  const inStock = new Map(options.items.map(({ _id, sizes }) => [_id, sizes]));
  const sizesFor = (id: string, quantity: number) =>
    (inStock.get(id) ?? []).filter((size) => size.quantity >= quantity);

  // With only one item there is nothing to choose.
  const startWith = ({ returnable }: OrderItem) => (items.length === 1 ? returnable : 0);

  const form = useForm({
    resolver: zodResolver(returnSchema(needsUpi)),
    defaultValues: {
      pieces: each(items, (item) => String(startWith(item))),
      newSizes: each(items, (item) =>
        sizesFor(item._id, startWith(item) || 1).some(({ name }) => name === item.size)
          ? item.size
          : "",
      ),
      reason: "",
      kind: "",
      note: "",
      upiId: "",
    },
  });
  const { errors, isSubmitting } = form.formState;
  const [pieces, kind] = useWatch({ control: form.control, name: ["pieces", "kind"] });
  const chosen = items.flatMap(({ _id, title }) => {
    const quantity = Number(pieces[_id]);
    return quantity ? [{ itemId: _id, quantity, title }] : [];
  });
  const refund = useRefundAmount(
    order._id,
    chosen.map(({ itemId, quantity }) => ({ itemId, quantity })),
  );
  // Nobody asks for money back without having seen how much it is.
  const isAmountMissing = kind === "REFUND" && chosen.length > 0 && !refund.data;
  const soldOut = chosen.find(({ itemId, quantity }) => !sizesFor(itemId, quantity).length);

  const choose = (id: string, quantity: number) => {
    form.setValue(`pieces.${id}`, String(quantity), { shouldDirty: true });
    form.clearErrors("pieces");
    // More pieces than there are of a size, or a product that is gone.
    const sizes = sizesFor(id, quantity || 1);
    if (!sizes.some(({ name }) => name === form.getValues(`newSizes.${id}`))) {
      form.setValue(`newSizes.${id}`, "");
    }
    if (quantity && !sizes.length && form.getValues("kind") === "REPLACEMENT") {
      form.setValue("kind", "");
    }
  };

  const submit = form.handleSubmit(async (body) => {
    const text = JSON.stringify(body);
    const requestKey = text === sent.text ? sent.requestKey : newRequestKey();
    setSent({ text, requestKey });
    try {
      await add.mutateAsync({ ...body, requestKey });
      onDone();
    } catch (error) {
      showApiError(form, error);
      // The order has changed, or the return was made and only the answer was lost. The form starts again then,
      // with the items that are left.
      if (!(error instanceof ApiError && error.status === 400)) void reloadOrders(queries);
    }
  });

  return (
    <form method="post" noValidate onSubmit={submit} className="max-w-2xl">
      <fieldset disabled={isSubmitting} className="min-w-0 space-y-8">
        <FormAlert>{errors.root?.message}</FormAlert>

        <fieldset className="min-w-0">
          <legend className="type-h3">Which items?</legend>
          <ul className="mt-3 space-y-3">
            {items.map((item) => (
              <ItemChoice
                key={item._id}
                item={item}
                quantity={Number(pieces[item._id])}
                onChange={(quantity) => choose(item._id, quantity)}
              />
            ))}
          </ul>
          <p role="alert" className="type-small font-medium text-madder not-empty:mt-2">
            {errors.pieces?.root?.message}
          </p>
        </fieldset>

        <div className="space-y-5">
          <SelectField
            label="What is the reason?"
            required
            error={errors.reason?.message}
            {...form.register("reason")}
          >
            <option value="">Choose a reason</option>
            {Object.entries(reasonText).map(([value, text]) => (
              <option key={value} value={value}>
                {text}
              </option>
            ))}
          </SelectField>
          <TextAreaField
            label="Tell us more"
            rows={3}
            maxLength={500}
            hint="For example where the damage is. It helps us to answer faster."
            error={errors.note?.message}
            {...form.register("note")}
          />
        </div>

        <fieldset className="min-w-0">
          <legend className="type-h3">What would you like?</legend>
          <div className="mt-3 space-y-3">
            <KindChoice
              icon={BadgeIndianRupee}
              title={
                chosen.length && refund.data
                  ? `${formatPrice(refund.data.refundAmount)} back`
                  : "My money back"
              }
              text={
                needsUpi
                  ? "We send it to your UPI ID once we have the items."
                  : "It goes back the way you paid once we have the items."
              }
              value="REFUND"
              {...form.register("kind")}
            />
            <KindChoice
              icon={RefreshCw}
              title="A replacement"
              text={
                soldOut
                  ? `Not possible: ${soldOut.title} is out of stock.`
                  : "The same again or another size. We reserve it for you now."
              }
              value="REPLACEMENT"
              disabled={Boolean(soldOut)}
              {...form.register("kind")}
            />
          </div>
          <p role="alert" className="type-small font-medium text-madder not-empty:mt-2">
            {errors.kind?.message}
          </p>
          {isAmountMissing &&
            (refund.isError ? (
              <div role="alert" className="mt-3 flex flex-wrap items-center gap-4">
                <p className="type-small font-medium text-madder">
                  We could not work out how much you get back.
                </p>
                <Button
                  size="sm"
                  variant="secondary"
                  loading={refund.isFetching}
                  onClick={() => void refund.refetch()}
                >
                  Try again
                </Button>
              </div>
            ) : (
              <p role="status" className="mt-2 type-small text-ink-soft">
                Working out how much you get back
              </p>
            ))}
        </fieldset>

        {kind === "REPLACEMENT" &&
          chosen.map(({ itemId, quantity, title }) => (
            <SelectField
              key={itemId}
              label={chosen.length > 1 ? `New size for ${title}` : "New size"}
              required
              error={errors.newSizes?.[itemId]?.message}
              {...form.register(`newSizes.${itemId}`)}
            >
              <option value="">Choose a size</option>
              {sizesFor(itemId, quantity).map(({ name }) => (
                <option key={name} value={name}>
                  {sizeLabel(name)}
                </option>
              ))}
            </SelectField>
          ))}
        {kind === "REFUND" && needsUpi && (
          <Field
            label="Your UPI ID"
            required
            inputMode="email"
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            maxLength={100}
            hint="You find it in your payment app, such as name@okbank. Please check it: money sent to a wrong ID is hard to get back."
            error={errors.upiId?.message}
            {...form.register("upiId")}
          />
        )}

        <div>
          <p className="mb-4 max-w-prose text-ink-soft">
            Items should be unworn and have their tags. We look at your request first, and then a
            courier comes to the address of the order.
          </p>
          <Button
            type="submit"
            size="lg"
            loading={isSubmitting}
            disabled={isAmountMissing}
            className="max-sm:w-full"
          >
            Ask for the return
          </Button>
        </div>
      </fieldset>
    </form>
  );
}

type ItemChoiceProps = {
  item: OrderItem;
  quantity: number;
  onChange: (quantity: number) => void;
};

function ItemChoice({ item, quantity, onChange }: ItemChoiceProps) {
  return (
    <li className="rounded-md border border-line-strong transition-colors has-checked:border-indigo has-checked:bg-indigo-wash">
      <label className="flex cursor-pointer gap-3 p-4">
        <input
          type="checkbox"
          checked={quantity > 0}
          onChange={({ target }) => onChange(target.checked ? item.returnable : 0)}
          className="mt-0.5 size-5 shrink-0 accent-indigo"
        />
        <ItemPhoto src={item.imageUrl} className="w-14 self-start" />
        <span className="min-w-0 flex-1">
          <span className="line-clamp-2 font-semibold wrap-anywhere">{item.title}</span>
          <span className="block type-small text-ink-soft">
            {sizeText(item.size)}, {formatPrice(item.unitDiscountedPrice)}
          </span>
        </span>
      </label>
      {quantity > 0 && item.returnable > 1 && (
        <div className="px-4 pb-4 sm:pl-12">
          <SelectField
            label="How many?"
            required
            value={quantity}
            onChange={({ target }) => onChange(Number(target.value))}
            className="max-w-40"
          >
            {Array.from({ length: item.returnable }, (_, index) => (
              <option key={index}>{index + 1}</option>
            ))}
          </SelectField>
        </div>
      )}
    </li>
  );
}

type KindChoiceProps = ComponentProps<"input"> & { icon: LucideIcon; title: string; text: string };

const KindChoice = ({ icon: Icon, title, text, ...props }: KindChoiceProps) => (
  <label className="flex cursor-pointer gap-3 rounded-md border border-line-strong p-4 transition-colors hover:border-ink has-checked:border-indigo has-checked:bg-indigo-wash has-disabled:cursor-not-allowed has-disabled:border-line has-disabled:bg-mist">
    <input type="radio" className="mt-0.5 size-5 shrink-0 accent-indigo" {...props} />
    <span className="min-w-0 flex-1">
      <span className="block font-semibold">{title}</span>
      <span className="block type-small text-ink-soft">{text}</span>
    </span>
    <Icon aria-hidden className="size-5 shrink-0 text-indigo" />
  </label>
);
