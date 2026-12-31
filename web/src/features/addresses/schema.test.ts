import assert from "node:assert/strict";
import { test } from "node:test";
import { addressSchema } from "./schema.ts";

const address = {
  firstName: "Asha",
  lastName: "Rao",
  mobile: "+91 98765 43210",
  zipCode: "560 001",
  streetAddress: " 12 MG Road ",
  city: "Bengaluru",
  state: "Karnataka",
  isDefault: false,
};
const wrongFields = (change: object) =>
  addressSchema.safeParse({ ...address, ...change }).error?.issues.map(({ path }) => path[0]) ?? [];

test("tidies what people type", () => {
  const { mobile, zipCode, streetAddress } = addressSchema.parse(address);
  assert.deepEqual([mobile, zipCode, streetAddress], ["+919876543210", "560001", "12 MG Road"]);
});

test("needs a mobile number, unlike the profile", () => {
  assert.deepEqual(wrongFields({ mobile: " " }), ["mobile"]);
  assert.deepEqual(wrongFields({ mobile: "12345" }), ["mobile"]);
});

test("accepts only Indian PIN codes", () => {
  for (const zipCode of ["", "56001", "5600011", "060001", "ABCDEF"]) {
    assert.deepEqual(wrongFields({ zipCode }), ["zipCode"], zipCode);
  }
});

test("needs a street, a city and a state", () => {
  assert.deepEqual(wrongFields({ streetAddress: "12", city: " ", state: "" }), [
    "streetAddress",
    "city",
    "state",
  ]);
});
