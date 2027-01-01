"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { ChevronLeft } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ComponentProps, type FormEvent } from "react";
import { useForm, useWatch } from "react-hook-form";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Field, SelectField } from "@/components/ui/field";
import { FormAlert } from "@/components/ui/form-alert";
import { Message } from "@/components/ui/message";
import { showApiError } from "@/features/account/form-errors";
import { OfferText } from "@/features/coupons/offers";
import { ApiError } from "@/lib/api/client";
import type { Offer, ShopCoupon } from "@/lib/api/types";
import { routes } from "@/lib/routes";
import { AdminSkeleton } from "./admin-frame";
import {
  couponSchema,
  couponStates,
  emptyCoupon,
  previewOffer,
  toForm,
  type CouponForm,
} from "./coupon-form";
import { useDeleteCoupon, useSaveCoupon, useShopCoupon } from "./use-shop-coupons";

const BackLink = () => (
  <Link
    href={routes.adminCoupons()}
    className="mb-2 -ml-1 inline-flex min-h-11 items-center gap-1 type-small font-medium underline-offset-4 hover:underline"
  >
    <ChevronLeft aria-hidden className="size-4" />
    All coupons
  </Link>
);

export function NewCoupon() {
  const router = useRouter();
  return (
    <div className="panel">
      <BackLink />
      <h1 className="mb-5 type-h2">Add a coupon</h1>
      <CouponFields onSaved={() => router.push(routes.adminCoupons())} />
    </div>
  );
}

export function EditCoupon({ id }: { id: string }) {
  const router = useRouter();
  const { data: coupon, isError, error, isFetching, refetch } = useShopCoupon(id);
  const remove = useDeleteCoupon();

  if (coupon) {
    const { label, tone } = couponStates[coupon.state];
    return (
      <div className="panel">
        <BackLink />
        <div className="mb-5 flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
              <h1 className="type-h2 wrap-anywhere">{coupon.code}</h1>
              <Badge tone={tone}>{label}</Badge>
            </div>
            <p className="mt-1 text-ink-soft">
              {coupon.usedCount === 1 ? "1 order" : `${coupon.usedCount} orders`} with this coupon,
              without cancelled ones
            </p>
          </div>
          {coupon.usedCount === 0 && (
            <ConfirmDialog
              trigger={<Button variant="secondary">Delete coupon</Button>}
              title={`Delete ${coupon.code}?`}
              confirmLabel="Delete coupon"
              cancelLabel="Keep it"
              onConfirm={async () => {
                await remove.mutateAsync(coupon._id);
                router.replace(routes.adminCoupons());
              }}
            >
              It stops working at once, and this cannot be undone. To stop it for a while, pause it
              instead.
            </ConfirmDialog>
          )}
        </div>
        <CouponFields
          coupon={coupon}
          reload={async () => {
            const { data, isError } = await refetch();
            return isError ? undefined : data;
          }}
        />
      </div>
    );
  }
  if (!isError) return <AdminSkeleton />;
  return (
    <div className="panel">
      <BackLink />
      {error instanceof ApiError && [400, 404].includes(error.status) ? (
        <Message heading="h1" title="We could not find this coupon">
          It may have been deleted.
        </Message>
      ) : (
        <Message
          heading="h1"
          title="We could not load this coupon"
          action={
            <Button loading={isFetching} onClick={() => void refetch()}>
              Try again
            </Button>
          }
        >
          Check your connection and try again.
        </Message>
      )}
    </div>
  );
}

type CouponFieldsProps = {
  /** The coupon to change. Without it, the form adds a new one. */
  coupon?: ShopCoupon;
  /** Loads the coupon again. Undefined when that failed. */
  reload?: () => Promise<ShopCoupon | undefined>;
  onSaved?: () => void;
};

function CouponFields({ coupon, reload, onSaved }: CouponFieldsProps) {
  const save = useSaveCoupon();
  const [note, setNote] = useState("");
  const form = useForm({
    resolver: zodResolver(couponSchema),
    defaultValues: coupon ? toForm(coupon) : emptyCoupon(),
  });
  const { errors, isSubmitting, isDirty } = form.formState;
  const kind = useWatch({ control: form.control, name: "kind" });
  const offer = useWatch({ control: form.control, compute: previewOffer });

  // Next.js keeps this page in memory after leaving it. An old message must not stay in it.
  useEffect(() => () => setNote(""), []);

  // A colleague can change the coupon while it is open. Without own changes, simply follow.
  const seen = useRef(coupon);
  const { reset } = form;
  useEffect(() => {
    if (!coupon || isDirty || coupon.revision === seen.current?.revision) return;
    seen.current = coupon;
    reset(toForm(coupon));
  }, [coupon, isDirty, reset]);

  /** Shows the colleague's changes, and keeps what was changed here. Nothing is saved yet. */
  const takeNewTerms = async (before: ShopCoupon) => {
    const typed = form.getValues();
    const fresh = await reload?.();
    if (!fresh) {
      form.setError("root", {
        message:
          "This coupon was changed in the meantime, and we could not load it. Please try again.",
      });
      return;
    }
    seen.current = fresh;
    reset(toForm(fresh));
    const old = toForm(before);
    for (const input of Object.keys(old) as (keyof CouponForm)[]) {
      if (typed[input] !== old[input]) form.setValue(input, typed[input], { shouldDirty: true });
    }
    form.setError("root", {
      message:
        "Nothing is saved yet. Someone else changed this coupon while you were editing. Their changes are in the form now. Please check it and save again.",
    });
  };

  const submit = (event: FormEvent) =>
    form.handleSubmit(
      async (checked) => {
        setNote("");
        const before = seen.current;
        try {
          const saved = await save.mutateAsync({ checked, before });
          if (coupon) seen.current = saved;
          reset(coupon ? toForm(saved) : emptyCoupon());
          setNote("Saved.");
          onSaved?.();
        } catch (error) {
          if (before && error instanceof ApiError && error.status === 409)
            await takeNewTerms(before);
          else showApiError(form, error);
        }
      },
      () => setNote(""),
    )(event);

  const number = { inputMode: "numeric", autoComplete: "off" } as const;
  const row = "grid items-start gap-5 sm:grid-cols-2";
  return (
    <form
      method="post"
      noValidate
      onSubmit={submit}
      aria-label={coupon ? "Edit the coupon" : "New coupon"}
      className="grid items-start gap-8 lg:grid-cols-[minmax(0,42rem)_minmax(0,1fr)]"
    >
      <fieldset disabled={isSubmitting} className="min-w-0 space-y-5">
        <FormAlert>{errors.root?.message}</FormAlert>
        {!coupon && (
          <Field
            label="Code"
            required
            maxLength={20}
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            hint="What customers type, such as DIWALI25. It cannot be changed later."
            className="sm:max-w-xs [&_input]:uppercase"
            error={errors.code?.message}
            {...form.register("code")}
          />
        )}
        <div className={row}>
          <SelectField label="Discount" required {...form.register("kind")}>
            <option value="PERCENT">A percentage</option>
            <option value="AMOUNT">A fixed amount</option>
          </SelectField>
          <Field
            label={kind === "PERCENT" ? "Percent" : "Amount in rupees"}
            required
            {...number}
            error={errors.value?.message}
            {...form.register("value")}
          />
          <Field
            label="Smallest order in rupees"
            required={kind === "AMOUNT"}
            {...number}
            hint="What the bag must cost, after product discounts."
            error={errors.minTotal?.message}
            {...form.register("minTotal")}
          />
          {kind === "PERCENT" && (
            <Field
              label="Highest discount in rupees"
              {...number}
              hint="Protects you with very large orders."
              error={errors.maxDiscount?.message}
              {...form.register("maxDiscount")}
            />
          )}
        </div>
        <div className={row}>
          <Field
            label="First day"
            type="date"
            required
            error={errors.startsOn?.message}
            {...form.register("startsOn")}
          />
          <Field
            label="Last day"
            type="date"
            hint="It works until midnight. Leave it empty for no end."
            error={errors.endsOn?.message}
            {...form.register("endsOn")}
          />
          <Field
            label="Uses for each customer"
            {...number}
            hint="Leave it empty for no limit."
            error={errors.maxUsesPerCustomer?.message}
            {...form.register("maxUsesPerCustomer")}
          />
          <Field
            label="Uses in total"
            {...number}
            hint="For all customers together."
            error={errors.maxUses?.message}
            {...form.register("maxUses")}
          />
        </div>
        <div>
          <Check {...form.register("isFirstOrderOnly")} label="Only for a first order" />
          <Check
            {...form.register("isPublic")}
            label="Show it in the shop"
            hint="Otherwise only people who know the code can use it."
          />
          <Check
            {...form.register("isActive")}
            label="Customers can use it"
            hint="Switch this off to pause the coupon."
          />
        </div>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          <Button type="submit" loading={isSubmitting}>
            {coupon ? "Save changes" : "Add coupon"}
          </Button>
          <p role="status" className="type-small font-semibold text-leaf">
            {!isDirty && note}
          </p>
        </div>
      </fieldset>
      <Preview offer={offer} />
    </form>
  );
}

function Preview({ offer }: { offer: Offer | undefined }) {
  return (
    <section aria-labelledby="preview" className="rounded-md bg-mist p-4 lg:sticky lg:top-35">
      <h2 id="preview" className="mb-3 type-h3">
        What customers read
      </h2>
      {offer ? (
        <OfferText offer={offer} />
      ) : (
        <p className="text-ink-soft">Enter the discount to see it.</p>
      )}
    </section>
  );
}

type CheckProps = ComponentProps<"input"> & { label: string; hint?: string };

const Check = ({ label, hint, ...props }: CheckProps) => (
  <label className="flex min-h-11 w-fit cursor-pointer items-start gap-3 py-2">
    <input type="checkbox" className="mt-0.5 size-5 shrink-0 accent-indigo" {...props} />
    <span>
      {label}
      {hint && <span className="block type-small text-ink-soft">{hint}</span>}
    </span>
  </label>
);
