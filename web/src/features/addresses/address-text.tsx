import type { AddressDetails } from "@/lib/api/types";

/** An address as it is written on a parcel. */
export const AddressText = ({ address }: { address: AddressDetails }) => (
  <span className="block wrap-anywhere">
    <span className="block font-semibold">
      {address.firstName} {address.lastName}
    </span>
    <span className="block">{address.streetAddress}</span>
    <span className="block">
      {address.city}, {address.state} {address.zipCode}
    </span>
    <span className="block text-ink-soft">Mobile: {address.mobile}</span>
  </span>
);
