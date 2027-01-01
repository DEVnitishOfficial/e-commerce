"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { TextAreaField } from "@/components/ui/field";
import { FormAlert } from "@/components/ui/form-alert";
import { Skeleton } from "@/components/ui/skeleton";
import { showApiError } from "@/features/account/form-errors";
import { useUser } from "@/features/account/user";
import type { OwnReview as Own, User } from "@/lib/api/types";
import { routes } from "@/lib/routes";
import { reviewSchema } from "./schema";
import { StarPicker } from "./star-picker";
import { StarRow } from "./star-row";
import { useOwnReview, useRefreshReviews, useSaveReview } from "./use-reviews";

/** The customer's own review, or how to write one. */
export function OwnReview({ productId }: { productId: string }) {
  const user = useUser();
  const own = useOwnReview(productId);

  if (user.data === null) {
    return (
      <p className="text-ink-soft">
        Bought this?{" "}
        <Link href={routes.login(routes.reviews(productId))} className="link-stitch text-ink">
          Log in to review it
        </Link>
      </p>
    );
  }
  if (user.data && own.data) {
    if (!own.data.canReview) {
      return (
        <p className="text-ink-soft">
          You can review this product after it has been delivered to you.
        </p>
      );
    }
    // A key for each customer, so one customer's text never stays for the next.
    return <Editor key={user.data._id} user={user.data} own={own.data} productId={productId} />;
  }
  const failed = user.isError ? user : own.isError ? own : undefined;
  if (!failed) return <Skeleton className="h-11 w-44" />;
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
      <p className="text-ink-soft">We could not check whether you can review this.</p>
      <Button
        variant="secondary"
        size="sm"
        loading={failed.isFetching}
        onClick={() => void failed.refetch()}
      >
        Try again
      </Button>
    </div>
  );
}

type EditorProps = { user: User; own: Own; productId: string };

function Editor({ user, own, productId }: EditorProps) {
  const [isOpen, setOpen] = useState(false);
  const [saved, setSaved] = useState(false);
  const refresh = useRefreshReviews(productId);
  const opener = useRef<HTMLButtonElement>(null);
  const returnFocus = useRef(false);

  // The button that opened the form is back only after the form is gone.
  useEffect(() => {
    if (isOpen || !returnFocus.current) return;
    returnFocus.current = false;
    opener.current?.focus();
  }, [isOpen]);

  // Next.js keeps this page in memory after leaving it. An open form must not stay in it.
  useEffect(
    () => () => {
      setOpen(false);
      setSaved(false);
    },
    [],
  );

  const close = (isSaved: boolean) => {
    returnFocus.current = true;
    setSaved(isSaved);
    setOpen(false);
  };
  const finish = async () => {
    // The review is saved. If only this fails, the page offers to try it again.
    await refresh.mutateAsync().catch(() => undefined);
    close(true);
  };
  const open = () => {
    setSaved(false);
    setOpen(true);
  };

  return (
    <div>
      {isOpen ? (
        <ReviewForm
          user={user}
          own={own}
          productId={productId}
          onSaved={finish}
          onCancel={() => close(false)}
        />
      ) : own.rating || own.review ? (
        <div className="rounded-md bg-mist p-4">
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
            <h3 className="type-h3">Your review</h3>
            <Button ref={opener} variant="secondary" size="sm" onClick={open}>
              Edit<span className="sr-only"> your review</span>
            </Button>
          </div>
          {own.rating && <StarRow rating={own.rating} className="mt-1" />}
          <p className="mt-1 max-w-prose wrap-anywhere whitespace-pre-line">
            {own.review ?? <span className="text-ink-soft">You gave stars without a text.</span>}
          </p>
        </div>
      ) : (
        <Button ref={opener} variant="secondary" onClick={open}>
          Write a review
        </Button>
      )}
      <p role="status" className="type-small font-semibold text-leaf not-empty:mt-2">
        {saved && "Thank you. Your review is saved."}
      </p>
      {saved && refresh.isError && (
        <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2">
          <p className="type-small">This page does not show it everywhere yet.</p>
          <Button
            variant="secondary"
            size="sm"
            loading={refresh.isPending}
            onClick={() => refresh.mutate()}
          >
            Update the page
          </Button>
        </div>
      )}
    </div>
  );
}

type ReviewFormProps = EditorProps & { onSaved: () => Promise<void>; onCancel: () => void };

function ReviewForm({ user, own, productId, onSaved, onCancel }: ReviewFormProps) {
  const save = useSaveReview(productId);
  const form = useForm({
    resolver: zodResolver(reviewSchema),
    defaultValues: { rating: own.rating ?? undefined, review: own.review ?? "" },
  });
  const { errors, isSubmitting } = form.formState;
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => heading.current?.focus(), []);

  const submit = form.handleSubmit(async (body) => {
    try {
      await save.mutateAsync(body);
      await onSaved();
    } catch (error) {
      showApiError(form, error);
    }
  });

  return (
    <form
      method="post"
      noValidate
      onSubmit={submit}
      aria-labelledby="own-review"
      className="max-w-2xl space-y-5 rounded-md border border-line p-4"
    >
      <h3 id="own-review" ref={heading} tabIndex={-1} className="type-h3 outline-none">
        {own.rating || own.review ? "Edit your review" : "Write a review"}
      </h3>
      <FormAlert>{errors.root?.message}</FormAlert>
      <Controller
        control={form.control}
        name="rating"
        render={({ field }) => (
          <StarPicker
            ref={field.ref}
            value={field.value}
            // What is on its way to the shop must stay what is shown.
            onChange={(stars) => !isSubmitting && field.onChange(stars)}
            error={errors.rating?.message}
          />
        )}
      />
      <TextAreaField
        label="Your review"
        rows={5}
        maxLength={2000}
        hint="How are the fit, the fabric and the colour? Would you buy it again?"
        error={errors.review?.message}
        readOnly={isSubmitting}
        {...form.register("review")}
      />
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" loading={isSubmitting}>
          Save review
        </Button>
        <Button variant="quiet" className="px-3" disabled={isSubmitting} onClick={onCancel}>
          Cancel
        </Button>
      </div>
      <p className="type-small text-ink-soft">
        Everyone can read your review. It is shown with the name {user.firstName}{" "}
        {user.lastName.charAt(0)}.
      </p>
    </form>
  );
}
