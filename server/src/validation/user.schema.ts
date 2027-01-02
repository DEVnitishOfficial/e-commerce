import { z } from "zod";
import { mobileNo, name, paginationSchema } from "./common.ts";

const email = z.string().trim().toLowerCase().max(254).pipe(z.email("must be a valid email address"));

// bcrypt ignores everything after 72 bytes, so longer passwords are refused instead of silently cut.
const newPassword = z
  .string()
  .min(8, "must be at least 8 characters")
  .refine((value) => Buffer.byteLength(value) <= 72, "must be at most 72 bytes");
const existingPassword = z.string().min(1, "is required").max(200);

// Unknown fields such as "role" are dropped, so nobody can sign up as an admin.
const signupSchema = z.object({
  firstName: name,
  lastName: name,
  email,
  password: newPassword,
  mobileNo: mobileNo.optional(),
});

const loginSchema = z.object({ email, password: existingPassword });

const updateProfileSchema = z
  // "mobileNo": null removes the saved number.
  .strictObject({ firstName: name.optional(), lastName: name.optional(), mobileNo: mobileNo.nullable().optional() })
  .refine((value) => Object.keys(value).length > 0, "Send at least one field to update");

const changePasswordSchema = z
  .object({ currentPassword: existingPassword, newPassword })
  .refine((value) => value.currentPassword !== value.newPassword, {
    path: ["newPassword"],
    message: "must be different from the current password",
  });

const forgotPasswordSchema = z.object({ email });
// The secret from the link in an email.
const linkToken = z.string().regex(/^[\w-]{43}$/, "is not complete. Please open the link from the email again");
const resetPasswordSchema = z.object({ token: linkToken, newPassword });
const confirmEmailSchema = z.object({ token: linkToken });

// Part of a name, an email address or a mobile number.
const listUsersSchema = paginationSchema.extend({ search: z.string().trim().max(254).optional() });

export {
  listUsersSchema,
  signupSchema,
  loginSchema,
  updateProfileSchema,
  changePasswordSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  confirmEmailSchema,
};

export type NewUser = z.infer<typeof signupSchema>;
export type Login = z.infer<typeof loginSchema>;
export type ProfileChanges = z.infer<typeof updateProfileSchema>;
export type PasswordChange = z.infer<typeof changePasswordSchema>;
export type ForgottenPassword = z.infer<typeof forgotPasswordSchema>;
export type PasswordReset = z.infer<typeof resetPasswordSchema>;
export type EmailProof = z.infer<typeof confirmEmailSchema>;
export type UserQuery = z.infer<typeof listUsersSchema>;
