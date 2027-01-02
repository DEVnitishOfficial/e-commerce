"use client";

import { useMutation } from "@tanstack/react-query";
import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { errorMessage } from "@/lib/api/client";
import { sessionApi } from "@/lib/api/session";

/** Below the email address on the profile page. */
export function EmailStatus({ isConfirmed }: { isConfirmed: boolean }) {
  const { mutate, reset, isPending, isSuccess, error } = useMutation({
    mutationFn: () => sessionApi("/user/email-confirmation", { method: "POST" }),
  });
  // Next.js keeps this page in memory after leaving it. Old messages must not stay in it.
  useEffect(() => reset, [reset]);

  if (isConfirmed) return <p className="type-small font-semibold text-leaf">Confirmed</p>;
  return (
    <>
      <p className="type-small text-ink-soft">
        Not confirmed yet. Please open the link in our email.
      </p>
      <Button
        variant="secondary"
        size="sm"
        className="mt-2"
        loading={isPending}
        onClick={() => mutate()}
      >
        Send me the link
      </Button>
      <p role="status" className="mt-1 type-small font-medium">
        {isSuccess && "It is on its way. Look in the spam folder too."}
      </p>
      <p role="alert" className="type-small font-medium text-madder">
        {error && errorMessage(error)}
      </p>
    </>
  );
}
