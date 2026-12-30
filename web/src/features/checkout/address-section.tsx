"use client";

import { Plus } from "lucide-react";
import { useId, useRef, useState, type RefObject } from "react";
import { Button } from "@/components/ui/button";
import type { User } from "@/features/account/user";
import { MAX_ADDRESSES, type Address } from "@/features/addresses/address";
import { AddressForm } from "@/features/addresses/address-form";
import { AddressText } from "@/features/addresses/address-text";

type AddressSectionProps = {
  customer: User;
  addresses: Address[];
  chosen: Address | undefined;
  onChoose: (id: string) => void;
  /** Nothing can be changed while an order is on its way. */
  disabled: boolean;
  /** Open while there is no address, or while one is being written. */
  form: RefObject<HTMLDivElement | null>;
};

export function AddressSection({
  customer,
  addresses,
  chosen,
  onChoose,
  disabled,
  form,
}: AddressSectionProps) {
  const [editing, setEditing] = useState<Address | "new">();
  const heading = useRef<HTMLHeadingElement>(null);
  const name = useId();
  const isFirst = addresses.length === 0;
  // From here on it is open like any other form. An address that arrives from elsewhere, such as
  // another tab, must not close it and throw away what was typed.
  if (isFirst && !editing) setEditing("new");

  const close = () => {
    setEditing(undefined);
    heading.current?.focus({ preventScroll: true });
  };

  return (
    <section aria-labelledby={`${name}-title`} className="panel">
      <h2 ref={heading} id={`${name}-title`} tabIndex={-1} className="type-h3 outline-none">
        Delivery address
      </h2>
      {editing ? (
        <div ref={form} className="mt-4">
          <AddressForm
            address={editing === "new" ? undefined : editing}
            customer={customer}
            isFirst={isFirst}
            onSaved={({ _id }) => {
              onChoose(_id);
              close();
            }}
            onCancel={isFirst ? undefined : close}
          />
        </div>
      ) : (
        <fieldset disabled={disabled} className="min-w-0">
          <ul className="mt-4 grid gap-3">
            {addresses.map((address) => (
              <li
                key={address._id}
                className="flex items-start gap-2 rounded-md border border-line pr-1 transition-colors has-checked:border-indigo has-checked:bg-indigo-wash"
              >
                <label className="flex min-w-0 flex-1 cursor-pointer gap-3 p-4">
                  <input
                    type="radio"
                    name={name}
                    value={address._id}
                    checked={address._id === chosen?._id}
                    onChange={() => onChoose(address._id)}
                    className="mt-0.5 size-5 shrink-0 accent-indigo"
                  />
                  <AddressText address={address} />
                </label>
                <Button
                  variant="quiet"
                  className="mt-1 px-3"
                  onClick={() => {
                    onChoose(address._id);
                    setEditing(address);
                  }}
                >
                  Edit<span className="sr-only">: {address.streetAddress}</span>
                </Button>
              </li>
            ))}
          </ul>
          {addresses.length < MAX_ADDRESSES && (
            <Button variant="quiet" className="mt-2 -ml-3 px-3" onClick={() => setEditing("new")}>
              <Plus aria-hidden />
              Add a new address
            </Button>
          )}
        </fieldset>
      )}
    </section>
  );
}
