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
import { signupSchema } from "./schemas";
import { useLeaveWhenSignedIn, useStartSession } from "./use-start-session";

export function SignupForm({ next }: { next: string }) {
  const start = useStartSession();
  useLeaveWhenSignedIn(next);
  const form = useForm({
    resolver: zodResolver(signupSchema),
    defaultValues: { firstName: "", lastName: "", email: "", mobileNo: "", password: "" },
  });
  const { reset } = form;
  const { errors, isSubmitting } = form.formState;

  // Next.js keeps this page in memory after leaving it. The password must not stay in it.
  useEffect(() => () => reset(), [reset]);

  const submit = form.handleSubmit(async (body) => {
    try {
      start(await cookieApi<NewSession>("/auth/signup", { method: "POST", body }));
    } catch (error) {
      if (error instanceof ApiError && error.status === 409) {
        const message = "This email already has an account. Log in below instead.";
        form.setError("email", { message }, { shouldFocus: true });
      } else {
        showApiError(form, error);
      }
    }
  });

  return (
    <form method="post" noValidate onSubmit={submit} className="space-y-5">
      <FormAlert>{errors.root?.message}</FormAlert>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field
          label="First name"
          autoComplete="given-name"
          required
          error={errors.firstName?.message}
          {...form.register("firstName")}
        />
        <Field
          label="Last name"
          autoComplete="family-name"
          required
          error={errors.lastName?.message}
          {...form.register("lastName")}
        />
      </div>
      <Field
        label="Email"
        type="email"
        autoComplete="username"
        required
        error={errors.email?.message}
        {...form.register("email")}
      />
      <Field
        label="Mobile number"
        type="tel"
        autoComplete="tel"
        error={errors.mobileNo?.message}
        {...form.register("mobileNo")}
      />
      <PasswordField
        label="Password"
        autoComplete="new-password"
        required
        hint="At least 8 characters"
        error={errors.password?.message}
        {...form.register("password")}
      />
      <Button type="submit" size="lg" loading={isSubmitting} className="w-full">
        Create account
      </Button>
      <p className="text-ink-soft">
        Already have an account?{" "}
        <Link href={routes.login(next)} className="link-stitch text-ink">
          Log in
        </Link>
      </p>
    </form>
  );
}
