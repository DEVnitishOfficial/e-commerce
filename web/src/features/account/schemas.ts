import { z } from "zod";
import "../../lib/zod-setup.ts";

// The API has the final word. These rules repeat server/src/validation/user.schema.ts, so that a mistake
// shows next to the input before anything is sent.

export const name = (label: string) =>
  z.string().trim().min(1, `Enter your ${label}`).max(50, "Use at most 50 characters");

const email = z
  .string()
  .trim()
  .toLowerCase()
  .min(1, "Enter your email address")
  .max(254, "This email address is too long")
  .pipe(z.email("Enter an email address such as name@example.com"));

// People write numbers as "+91 98765 43210". Empty means that there is none.
export const mobileNo = z
  .string()
  .transform((value) => value.replace(/[\s()-]/g, ""))
  .refine((value) => value === "" || /^\+?[0-9]{10,15}$/.test(value), "Enter 10 to 15 digits");

const newPassword = z
  .string()
  .min(8, "Use at least 8 characters")
  // The API cannot use more than 72 bytes. A letter is one byte, and an emoji is four.
  .refine((value) => new TextEncoder().encode(value).length <= 72, "This password is too long");

export const loginSchema = z.object({ email, password: z.string().min(1, "Enter your password") });

export const forgotPasswordSchema = z.object({ email });

export const resetPasswordSchema = z.object({ newPassword });

export const signupSchema = z.object({
  firstName: name("first name"),
  lastName: name("last name"),
  email,
  mobileNo: mobileNo.transform((value) => value || undefined),
  password: newPassword,
});

export const profileSchema = z.object({
  firstName: name("first name"),
  lastName: name("last name"),
  // Null removes the number that was saved before.
  mobileNo: mobileNo.transform((value) => value || null),
});

export const passwordSchema = z
  .object({ currentPassword: z.string().min(1, "Enter your current password"), newPassword })
  .refine((value) => value.currentPassword !== value.newPassword, {
    path: ["newPassword"],
    message: "Choose a password that is different from the current one",
  });
