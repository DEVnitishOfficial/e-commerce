import assert from "node:assert/strict";
import { test } from "node:test";
import { withSaved } from "./address-list.ts";
import type { Address } from "./address.ts";

const address = (_id: string, change: Partial<Address> = {}): Address => ({
  _id,
  firstName: "Asha",
  lastName: "Rao",
  streetAddress: "12 MG Road",
  city: "Pune",
  state: "Maharashtra",
  zipCode: "411001",
  mobile: "9876543210",
  isDefault: false,
  ...change,
});
const list = [address("home", { isDefault: true }), address("office")];
const ids = (addresses: Address[]) => addresses.map(({ _id }) => _id);

test("a new address comes after the default", () => {
  assert.deepEqual(ids(withSaved(list, address("parents"))), ["home", "parents", "office"]);
  assert.deepEqual(ids(withSaved([], address("home", { isDefault: true }))), ["home"]);
});

test("a changed address stays in its place", () => {
  const next = withSaved(list, address("office", { city: "Mumbai" }));
  assert.deepEqual(ids(next), ["home", "office"]);
  assert.equal(next[1]?.city, "Mumbai");
});

test("a new default replaces the old one and does not change the given list", () => {
  const next = withSaved(list, address("office", { isDefault: true }));
  assert.deepEqual(
    next.map(({ _id, isDefault }) => [_id, isDefault]),
    [
      ["office", true],
      ["home", false],
    ],
  );
  assert.equal(list[0]?.isDefault, true);
});
