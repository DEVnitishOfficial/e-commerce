import assert from "node:assert/strict";
import { test } from "node:test";
import type { Address } from "@/lib/api/types";
import { withSaved } from "./address-list.ts";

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
const list = [address("2-home", { isDefault: true }), address("1-office")];
const ids = (addresses: Address[]) => addresses.map(({ _id }) => _id);

test("a new address comes after the default", () => {
  assert.deepEqual(ids(withSaved(list, address("3-parents"))), ["2-home", "3-parents", "1-office"]);
  assert.deepEqual(ids(withSaved([], address("2-home", { isDefault: true }))), ["2-home"]);
});

test("a changed address stays in its place", () => {
  const next = withSaved(list, address("1-office", { city: "Mumbai" }));
  assert.deepEqual(ids(next), ["2-home", "1-office"]);
  assert.equal(next[1]?.city, "Mumbai");
});

test("a new default replaces the old one and does not change the given list", () => {
  const next = withSaved(list, address("1-office", { isDefault: true }));
  assert.deepEqual(
    next.map(({ _id, isDefault }) => [_id, isDefault]),
    [
      ["1-office", true],
      ["2-home", false],
    ],
  );
  assert.equal(list[0]?.isDefault, true);
});

test("an old default goes back to its place by age", () => {
  const three = [address("1-office", { isDefault: true }), address("3-parents"), address("2-home")];
  const next = withSaved(three, address("2-home", { isDefault: true }));
  assert.deepEqual(ids(next), ["2-home", "3-parents", "1-office"]);
});
