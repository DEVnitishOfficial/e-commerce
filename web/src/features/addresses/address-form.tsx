"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Field, SelectField } from "@/components/ui/field";
import { FormAlert } from "@/components/ui/form-alert";
import { showApiError } from "@/features/account/form-errors";
import type { User } from "@/features/account/user";
import { states, type Address } from "./address";
import { addressSchema } from "./schema";
import { useAddresses, useSaveAddress } from "./use-addresses";

type AddressFormProps = {
  /** The address to change. Without it, the form adds a new one. */
  address?: Address;
  /** Fills in the name and number of a new address. */
  customer: User;
  /** The first address becomes the default by itself. */
  isFirst: boolean;
  onSaved: (address: Address) => void;
  onCancel?: () => void;
};

export function AddressForm({ address, customer, isFirst, onSaved, onCancel }: AddressFormProps) {
  const save = useSaveAddress();
  const { data: addresses } = useAddresses();
  // Deleted elsewhere while it was being changed: saving adds it again, so nothing typed is lost.
  const isGone = addresses?.every(({ _id }) => _id !== address?._id);
  const form = useForm({
    resolver: zodResolver(addressSchema),
    defaultValues: {
      firstName: address?.firstName ?? customer.firstName,
      lastName: address?.lastName ?? customer.lastName,
      mobile: address?.mobile ?? customer.mobileNo ?? "",
      zipCode: address?.zipCode ?? "",
      streetAddress: address?.streetAddress ?? "",
      city: address?.city ?? "",
      state: address?.state ?? "",
      isDefault: false,
    },
  });
  const { setFocus } = form;
  const { errors, isSubmitting } = form.formState;

  // The customer asked for this form, so continue in it. The first form is simply part of the page.
  // Only when it opens: the list can change while someone is typing.
  const [takesFocus] = useState(!isFirst);
  useEffect(() => {
    if (takesFocus) setFocus("firstName");
  }, [takesFocus, setFocus]);

  const submit = form.handleSubmit(async ({ isDefault, ...details }) => {
    try {
      const body = { ...details, ...(isDefault && { isDefault }) };
      onSaved(await save.mutateAsync({ id: isGone ? undefined : address?._id, ...body }));
    } catch (error) {
      showApiError(form, error);
    }
  });

  // An address from elsewhere may have its state written differently.
  const known = !address || states.includes(address.state);

  return (
    <form method="post" noValidate onSubmit={submit} className="max-w-xl space-y-5">
      <FormAlert>{errors.root?.message}</FormAlert>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field
          label="First name"
          autoComplete="given-name"
          required
          error={errors.firstName?.message}
          {...form.register("firstName")}
        />
        <Field
          label="Last name"
          autoComplete="family-name"
          required
          error={errors.lastName?.message}
          {...form.register("lastName")}
        />
        <Field
          label="Mobile number"
          type="tel"
          autoComplete="tel"
          required
          hint="For questions about the delivery"
          error={errors.mobile?.message}
          {...form.register("mobile")}
        />
        <Field
          label="PIN code"
          inputMode="numeric"
          autoComplete="postal-code"
          required
          error={errors.zipCode?.message}
          {...form.register("zipCode")}
        />
      </div>
      <Field
        label="House number, street and area"
        autoComplete="street-address"
        required
        error={errors.streetAddress?.message}
        {...form.register("streetAddress")}
      />
      <div className="grid gap-5 sm:grid-cols-2">
        <Field
          label="City or town"
          autoComplete="address-level2"
          required
          error={errors.city?.message}
          {...form.register("city")}
        />
        <SelectField
          label="State"
          autoComplete="address-level1"
          required
          error={errors.state?.message}
          {...form.register("state")}
        >
          <option value="" disabled>
            Choose a state
          </option>
          {!known && <option>{address.state}</option>}
          {states.map((state) => (
            <option key={state}>{state}</option>
          ))}
        </SelectField>
      </div>
      {!isFirst && !address?.isDefault && (
        <label className="flex min-h-11 w-fit cursor-pointer items-center gap-3">
          <input type="checkbox" className="size-5 accent-indigo" {...form.register("isDefault")} />
          Use this as my default address
        </label>
      )}
      <div className="flex flex-wrap gap-3">
        <Button type="submit" loading={isSubmitting}>
          Save address
        </Button>
        {onCancel && (
          <Button variant="quiet" disabled={isSubmitting} onClick={onCancel}>
            Cancel
          </Button>
        )}
      </div>
    </form>
  );
}
