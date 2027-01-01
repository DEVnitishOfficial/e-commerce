"use client";

import { Plus } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Message } from "@/components/ui/message";
import { Skeleton } from "@/components/ui/skeleton";
import { useCustomer } from "@/features/account/account-frame";
import { errorMessage } from "@/lib/api/client";
import type { Address } from "@/lib/api/types";
import { MAX_ADDRESSES } from "./address";
import { AddressForm } from "./address-form";
import { AddressText } from "./address-text";
import { useAddresses, useDeleteAddress, useSaveAddress } from "./use-addresses";

/** The page where customers keep their addresses. */
export function AddressBook() {
  const customer = useCustomer();
  const { data: addresses, isError, isFetching, refetch } = useAddresses();
  const [editing, setEditing] = useState<Address | "new">();
  const heading = useRef<HTMLHeadingElement>(null);

  // Next.js keeps this page in memory after leaving it. A half-filled form must not stay in it.
  useEffect(() => () => setEditing(undefined), []);

  const close = () => {
    setEditing(undefined);
    heading.current?.focus();
  };

  return (
    <>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <h1 ref={heading} tabIndex={-1} className="type-h2 outline-none">
          {editing === "new" ? "Add an address" : editing ? "Edit address" : "My addresses"}
        </h1>
        {!editing && Boolean(addresses?.length) && (
          <Button
            variant="secondary"
            disabled={(addresses?.length ?? 0) >= MAX_ADDRESSES}
            onClick={() => setEditing("new")}
          >
            <Plus aria-hidden />
            Add an address
          </Button>
        )}
      </div>
      {editing ? (
        <AddressForm
          address={editing === "new" ? undefined : editing}
          customer={customer}
          isFirst={!addresses?.length}
          onSaved={close}
          onCancel={close}
        />
      ) : addresses?.length ? (
        <ul className="grid gap-3 xl:grid-cols-2">
          {addresses.map((address) => (
            <AddressCard
              key={address._id}
              address={address}
              onEdit={() => setEditing(address)}
              onDeleted={close}
            />
          ))}
        </ul>
      ) : addresses ? (
        <Message
          title="No addresses yet"
          action={<Button onClick={() => setEditing("new")}>Add an address</Button>}
        >
          Save where you want your parcels, and checking out takes only a moment.
        </Message>
      ) : isError ? (
        <Message
          title="We could not load your addresses"
          action={
            <Button loading={isFetching} onClick={() => void refetch()}>
              Try again
            </Button>
          }
        >
          Check your connection and try again.
        </Message>
      ) : (
        <AddressesSkeleton />
      )}
    </>
  );
}

type AddressCardProps = { address: Address; onEdit: () => void; onDeleted: () => void };

function AddressCard({ address, onEdit, onDeleted }: AddressCardProps) {
  const save = useSaveAddress();
  const remove = useDeleteAddress();
  const which = <span className="sr-only">: {address.streetAddress}</span>;

  return (
    <li className="flex flex-col rounded-md border border-line p-4">
      {address.isDefault && (
        <Badge tone="info" className="mb-2 self-start">
          Default
        </Badge>
      )}
      <AddressText address={address} />
      <div className="mt-auto -ml-3 flex flex-wrap pt-2">
        <Button variant="quiet" className="px-3" onClick={onEdit}>
          Edit{which}
        </Button>
        <ConfirmDialog
          trigger={
            <Button variant="quiet" className="px-3">
              Delete{which}
            </Button>
          }
          title="Delete this address?"
          confirmLabel="Delete address"
          onConfirm={async () => {
            await remove.mutateAsync(address._id);
            onDeleted();
          }}
        >
          Orders you have already placed are not affected.
        </ConfirmDialog>
        {!address.isDefault && (
          <Button
            variant="quiet"
            className="px-3"
            loading={save.isPending}
            onClick={() => save.mutate({ id: address._id, isDefault: true })}
          >
            Make default{which}
          </Button>
        )}
      </div>
      <p role="alert" className="type-small font-medium text-madder">
        {save.isError && errorMessage(save.error)}
      </p>
    </li>
  );
}

export const AddressesSkeleton = () => (
  <div role="status" className="space-y-3">
    <span className="sr-only">Loading your addresses</span>
    <Skeleton className="h-36" />
    <Skeleton className="h-36" />
  </div>
);
