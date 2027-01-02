"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { FormAlert } from "@/components/ui/form-alert";
import { PasswordField } from "@/components/ui/password-field";
import { ApiError } from "@/lib/api/client";
import { cookieApi } from "@/lib/api/session";
import type { NewSession } from "@/lib/api/types";
import { routes } from "@/lib/routes";
import { showApiError } from "./form-errors";
import { loginSchema } from "./schemas";
import { useLeaveWhenSignedIn, useStartSession } from "./use-start-session";

/** "note" tells the customer why they have to log in. */
export function LoginForm({ next, note }: { next: string; note?: string }) {
  const start = useStartSession();
  useLeaveWhenSignedIn(next);
  const form = useForm({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  });
  const { reset } = form;
  const { errors, isSubmitting } = form.formState;

  // Next.js keeps this page in memory after leaving it. The password must not stay in it.
  useEffect(() => () => reset(), [reset]);

  const submit = form.handleSubmit(async (body) => {
    try {
      start(await cookieApi<NewSession>("/auth/login", { method: "POST", body }));
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        // Never say which of the two is wrong. That would show who has an account.
        form.setError("root", { message: "The email or the password is not correct." });
        form.setFocus("password", { shouldSelect: true });
      } else {
        showApiError(form, error);
      }
    }
  });

  return (
    <form method="post" noValidate onSubmit={submit} className="space-y-5">
      {note && (
        <p className="rounded-sm bg-indigo-wash px-4 py-3 type-small font-medium text-indigo">
          {note}
        </p>
      )}
      <FormAlert>{errors.root?.message}</FormAlert>
      <Field
        label="Email"
        type="email"
        autoComplete="username"
        required
        error={errors.email?.message}
        {...form.register("email")}
      />
      <PasswordField
        label="Password"
        autoComplete="current-password"
        required
        error={errors.password?.message}
        {...form.register("password")}
      />
      <p className="-mt-2">
        <Link href={routes.forgotPassword(next)} className="type-small link-stitch">
          Forgot your password?
        </Link>
      </p>
      <Button type="submit" size="lg" loading={isSubmitting} className="w-full">
        Log in
      </Button>
      <p className="text-ink-soft">
        New here?{" "}
        <Link href={routes.signup(next)} className="link-stitch text-ink">
          Create an account
        </Link>
      </p>
    </form>
  );
}
