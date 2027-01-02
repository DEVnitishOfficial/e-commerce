"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { FormAlert } from "@/components/ui/form-alert";
import { sessionApi } from "@/lib/api/session";
import type { User } from "@/lib/api/types";
import { formatDate } from "@/lib/format";
import { useCustomer } from "./account-frame";
import { EmailStatus } from "./email-status";
import { showApiError } from "./form-errors";
import { profileSchema } from "./schemas";
import { userKey } from "./user";

const toValues = ({ firstName, lastName, mobileNo }: User) => ({
  firstName,
  lastName,
  mobileNo: mobileNo ?? "",
});

export function ProfileForm() {
  const user = useCustomer();
  const queries = useQueryClient();
  const form = useForm({
    resolver: zodResolver(profileSchema),
    defaultValues: toValues(user),
    // Follows changes from another tab or device, but never replaces what the customer is typing.
    values: toValues(user),
    resetOptions: { keepDirtyValues: true },
  });
  const { reset } = form;
  const { errors, isSubmitting } = form.formState;
  const [saved, setSaved] = useState(false);

  // Next.js keeps this page in memory after leaving it. Unsaved changes and old messages must not stay in it.
  useEffect(
    () => () => {
      reset();
      setSaved(false);
    },
    [reset],
  );

  const submit = form.handleSubmit(async (body) => {
    try {
      const customer = await sessionApi<User>("/user/profile", { method: "PATCH", body });
      queries.setQueryData(userKey, customer);
      // The API may have tidied the values, so show what was really saved.
      reset(toValues(customer));
      setSaved(true);
    } catch (error) {
      showApiError(form, error);
    }
  });

  return (
    <>
      <h1 className="type-h2">My profile</h1>
      <dl className="mt-5 grid max-w-xl gap-x-6 gap-y-4 border-b border-line pb-6 sm:grid-cols-2">
        <div>
          <dt className="type-small text-ink-soft">Email</dt>
          <dd>
            <p className="font-medium wrap-anywhere">{user.email}</p>
            <EmailStatus isConfirmed={user.isEmailConfirmed} />
          </dd>
        </div>
        <div>
          <dt className="type-small text-ink-soft">Customer since</dt>
          <dd className="font-medium">{formatDate(user.createdAt)}</dd>
        </div>
      </dl>
      <form
        method="post"
        noValidate
        onSubmit={submit}
        onChange={() => setSaved(false)}
        className="mt-6 max-w-xl space-y-5"
      >
        <FormAlert>{errors.root?.message}</FormAlert>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field
            label="First name"
            autoComplete="given-name"
            required
            error={errors.firstName?.message}
            readOnly={isSubmitting}
            {...form.register("firstName")}
          />
          <Field
            label="Last name"
            autoComplete="family-name"
            required
            error={errors.lastName?.message}
            readOnly={isSubmitting}
            {...form.register("lastName")}
          />
        </div>
        <Field
          label="Mobile number"
          type="tel"
          autoComplete="tel"
          error={errors.mobileNo?.message}
          readOnly={isSubmitting}
          {...form.register("mobileNo")}
        />
        <div className="flex flex-wrap items-center gap-4">
          <Button type="submit" loading={isSubmitting}>
            Save changes
          </Button>
          <p role="status" className="type-small font-semibold text-leaf">
            {saved && "Your changes are saved"}
          </p>
        </div>
      </form>
    </>
  );
}
