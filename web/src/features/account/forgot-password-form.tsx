"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { FormAlert } from "@/components/ui/form-alert";
import { api } from "@/lib/api/client";
import { routes } from "@/lib/routes";
import { showApiError } from "./form-errors";
import { forgotPasswordSchema } from "./schemas";

/** "next" is where the customer was going, for when they remember the password after all. */
export function ForgotPasswordForm({ next }: { next: string }) {
  const [sentTo, setSentTo] = useState<string>();
  const form = useForm({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: "" },
  });
  const { reset } = form;
  const { errors, isSubmitting } = form.formState;

  // Next.js keeps this page in memory after leaving it. The address must not stay in it.
  useEffect(
    () => () => {
      reset();
      setSentTo(undefined);
    },
    [reset],
  );

  const submit = form.handleSubmit(async (body) => {
    try {
      await api("/auth/forgot-password", { method: "POST", body });
      setSentTo(body.email);
    } catch (error) {
      showApiError(form, error);
    }
  });

  if (sentTo) return <EmailSent email={sentTo} onBack={() => setSentTo(undefined)} />;
  return (
    <form method="post" noValidate onSubmit={submit} className="space-y-5">
      <FormAlert>{errors.root?.message}</FormAlert>
      <Field
        label="Email"
        type="email"
        autoComplete="username"
        required
        error={errors.email?.message}
        {...form.register("email")}
      />
      <Button type="submit" size="lg" loading={isSubmitting} className="w-full">
        Send me a link
      </Button>
      <p className="text-ink-soft">
        Remembered it?{" "}
        <Link href={routes.login(next)} className="link-stitch text-ink">
          Log in
        </Link>
      </p>
    </form>
  );
}

function EmailSent({ email, onBack }: { email: string; onBack: () => void }) {
  const title = useRef<HTMLHeadingElement>(null);
  // The form that was sent is gone. Continue from here, for keyboards and screen readers.
  useEffect(() => title.current?.focus(), []);
  return (
    <div className="space-y-4">
      <h2 ref={title} tabIndex={-1} className="type-h3 outline-none">
        Look in your mailbox
      </h2>
      {/* Never say whether there is an account. That would show who shops here. */}
      <p>
        If <span className="font-semibold wrap-anywhere">{email}</span> has an account, an email
        with a link is on its way. The link works for one hour.
      </p>
      <p className="text-ink-soft">
        Nothing there after a few minutes? Look in the spam folder, or check the address.
      </p>
      <Button variant="secondary" onClick={onBack}>
        Use another address or send it again
      </Button>
    </div>
  );
}
