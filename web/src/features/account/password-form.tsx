"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { FormAlert } from "@/components/ui/form-alert";
import { PasswordField } from "@/components/ui/password-field";
import { ApiError } from "@/lib/api/client";
import { sessionApi } from "@/lib/api/session";
import type { NewSession } from "@/lib/api/types";
import { useCustomer } from "./account-frame";
import { showApiError } from "./form-errors";
import { passwordSchema } from "./schemas";
import { useStartSession } from "./use-start-session";

export function PasswordForm() {
  const user = useCustomer();
  const start = useStartSession();
  const [changed, setChanged] = useState(false);
  const form = useForm({
    resolver: zodResolver(passwordSchema),
    defaultValues: { currentPassword: "", newPassword: "" },
  });
  const { reset } = form;
  const { errors, isSubmitting } = form.formState;

  // Next.js keeps this page in memory after leaving it. Passwords and old messages must not stay in it.
  useEffect(
    () => () => {
      reset();
      setChanged(false);
    },
    [reset],
  );

  const submit = form.handleSubmit(async (body) => {
    setChanged(false);
    try {
      // The API ends every login of this customer, and starts a new one for this browser.
      const options = { method: "PUT", body, withCookie: true } as const;
      start(await sessionApi<NewSession>("/user/password", options));
      reset();
      setChanged(true);
    } catch (error) {
      if (error instanceof ApiError && error.status === 400 && !error.fields.length) {
        const message = "This is not your current password";
        form.setError("currentPassword", { message }, { shouldFocus: true });
      } else {
        showApiError(form, error);
      }
    }
  });

  return (
    <>
      <h1 className="type-h2">Password</h1>
      <p className="mt-2 max-w-prose text-ink-soft">
        After you change it, every other phone and computer is logged out of your account.
      </p>
      <form method="post" noValidate onSubmit={submit} className="mt-6 max-w-md space-y-5">
        <FormAlert>{errors.root?.message}</FormAlert>
        {/* Tells password managers which account the new password belongs to. */}
        <input type="text" autoComplete="username" value={user.email} readOnly hidden />
        <PasswordField
          label="Current password"
          autoComplete="current-password"
          required
          error={errors.currentPassword?.message}
          {...form.register("currentPassword")}
        />
        <PasswordField
          label="New password"
          autoComplete="new-password"
          required
          hint="At least 8 characters"
          error={errors.newPassword?.message}
          {...form.register("newPassword")}
        />
        <Button type="submit" loading={isSubmitting}>
          Change password
        </Button>
        <p role="status" className="type-small font-semibold text-leaf">
          {changed && "Your password is changed. Other devices are logged out."}
        </p>
      </form>
    </>
  );
}
