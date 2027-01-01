import type { Address } from "@/lib/api/types";

/** The list after saving an address, in the API's order: the default first, then the newest. */
export function withSaved(list: Address[], saved: Address): Address[] {
  const isNew = !list.some(({ _id }) => _id === saved._id);
  const next = (isNew ? [saved, ...list] : list).map((address) => {
    if (address._id === saved._id) return saved;
    // There is only one default.
    return saved.isDefault ? { ...address, isDefault: false } : address;
  });
  // Newer ids are greater.
  const byNewest = (a: Address, b: Address) => (a._id < b._id ? 1 : -1);
  return next.sort((a, b) => Number(b.isDefault) - Number(a.isDefault) || byNewest(a, b));
}
