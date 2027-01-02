"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { FormAlert } from "@/components/ui/form-alert";
import { PasswordField } from "@/components/ui/password-field";
import { api, ApiError } from "@/lib/api/client";
import { endSession, forgetSession, mayBeSignedIn } from "@/lib/api/session";
import { routes } from "@/lib/routes";
import { useLinkToken } from "@/lib/use-link-token";
import { AuthFormSkeleton } from "./auth-page";
import { showApiError } from "./form-errors";
import { resetPasswordSchema } from "./schemas";

export function ResetPasswordForm() {
  const token = useLinkToken();
  const router = useRouter();
  const [usedToken, setUsedToken] = useState<string>();
  const form = useForm({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { newPassword: "" },
  });
  const { reset } = form;
  const { errors, isSubmitting } = form.formState;

  // Next.js keeps this page in memory after leaving it. The password must not stay in it.
  useEffect(() => () => reset(), [reset]);

  const submit = form.handleSubmit(async ({ newPassword }) => {
    try {
      await api("/auth/reset-password", { method: "POST", body: { token, newPassword } });
      // The old login of this browser has ended too. The next page asks for the new password.
      if (mayBeSignedIn()) await endSession().catch(forgetSession);
      router.replace(routes.login(undefined, "password"));
    } catch (error) {
      const isLink = error instanceof ApiError && error.status === 400;
      // Nothing is wrong with the password, so it is the link.
      if (isLink && !error.fields.some(({ field }) => field === "newPassword")) setUsedToken(token);
      else showApiError(form, error);
    }
  });

  if (token === undefined) return <AuthFormSkeleton />;
  if (!token || token === usedToken) {
    return (
      <div role="alert" className="space-y-4">
        <p className="font-semibold">This link does not work any more.</p>
        <p className="text-ink-soft">
          A link works once, for one hour. Ask for a new one, and use the newest email.
        </p>
        <Button asChild>
          <Link href={routes.forgotPassword()}>Send me a new link</Link>
        </Button>
      </div>
    );
  }
  return (
    <form method="post" noValidate onSubmit={submit} className="space-y-5">
      <FormAlert>{errors.root?.message}</FormAlert>
      <PasswordField
        label="New password"
        autoComplete="new-password"
        required
        hint="At least 8 characters"
        error={errors.newPassword?.message}
        {...form.register("newPassword")}
      />
      <Button type="submit" size="lg" loading={isSubmitting} className="w-full">
        Save new password
      </Button>
    </form>
  );
}
