import assert from "node:assert/strict";
import { test } from "node:test";
import type { z } from "zod";
import {
  forgotPasswordSchema,
  loginSchema,
  passwordSchema,
  profileSchema,
  resetPasswordSchema,
  signupSchema,
} from "./schemas.ts";

const signup = {
  firstName: " Asha ",
  lastName: "Rao",
  email: " Asha@Example.com ",
  mobileNo: "",
  password: "password123",
};
const wrongFields = (schema: z.ZodType, value: unknown) =>
  schema.safeParse(value).error?.issues.map(({ path }) => path.join(".")) ?? [];

test("tidies up what was typed", () => {
  const person = signupSchema.parse({ ...signup, mobileNo: "+91 98765-43210" });
  assert.equal(person.firstName, "Asha");
  assert.equal(person.email, "asha@example.com");
  assert.equal(person.mobileNo, "+919876543210");
});

test("an empty mobile number is left out when signing up, and removed in the profile", () => {
  assert.equal(signupSchema.parse(signup).mobileNo, undefined);
  assert.equal(profileSchema.parse({ ...signup, mobileNo: " " }).mobileNo, null);
});

test("a forgotten password needs an address, and the new one the same rules as at sign-up", () => {
  assert.equal(
    forgotPasswordSchema.parse({ email: " Asha@Example.com " }).email,
    "asha@example.com",
  );
  assert.deepEqual(wrongFields(forgotPasswordSchema, { email: "asha" }), ["email"]);
  assert.deepEqual(wrongFields(resetPasswordSchema, { newPassword: "short" }), ["newPassword"]);
});

test("names every wrong field", () => {
  const nothing = { firstName: " ", lastName: "", email: "", mobileNo: "12", password: "short" };
  assert.deepEqual(new Set(wrongFields(signupSchema, nothing)), new Set(Object.keys(nothing)));
  assert.deepEqual(wrongFields(loginSchema, { email: "a@b", password: "" }), ["email", "password"]);
});

test("follows the API's limits for passwords", () => {
  const change = (newPassword: string) =>
    wrongFields(passwordSchema, { currentPassword: "password123", newPassword });
  assert.deepEqual(change("a".repeat(72)), []);
  assert.deepEqual(change("a".repeat(73)), ["newPassword"]);
  assert.deepEqual(change("😀".repeat(19)), ["newPassword"]);
  assert.deepEqual(change("password123"), ["newPassword"]);
});
