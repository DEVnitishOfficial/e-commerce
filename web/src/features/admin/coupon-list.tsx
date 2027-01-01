"use client";

import { ChevronRight, Plus } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { offerTerms, offerTitle } from "@/features/coupons/offer-text";
import type { ShopCoupon } from "@/lib/api/types";
import { formatDate } from "@/lib/format";
import { routes } from "@/lib/routes";
import { wholeNumber } from "@/lib/whole-number";
import { AdminResults } from "./admin-list";
import { couponStates } from "./coupon-form";
import { useShopCoupons } from "./use-shop-coupons";

/** Every coupon, the newest first. */
export function CouponList() {
  const page = wholeNumber(useSearchParams().get("page"), 1, 100_000) ?? 1;
  return (
    <div className="panel">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
        <h1 className="type-h2">Coupons</h1>
        <Button asChild>
          <Link href={routes.adminNewCoupon}>
            <Plus aria-hidden />
            Add coupon
          </Link>
        </Button>
      </div>
      <AdminResults
        list={useShopCoupons(page)}
        things="coupons"
        page={page}
        href={routes.adminCoupons}
        nothing="No coupons yet"
        row={(coupon) => <CouponRow key={coupon._id} coupon={coupon} />}
      />
    </div>
  );
}

function CouponRow({ coupon }: { coupon: ShopCoupon }) {
  const { label, tone } = couponStates[coupon.state];
  return (
    <li className="relative flex items-center gap-3 px-2 py-3 transition-colors hover:bg-mist sm:gap-4">
      <div className="grid min-w-0 flex-1 grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-1 lg:grid-cols-[12rem_minmax(0,1fr)_9rem_6.5rem] lg:items-center lg:gap-x-6">
        <div className="min-w-0">
          {/* The link covers the whole row. */}
          <Link
            href={routes.adminCoupon(coupon._id)}
            className="font-bold tracking-wide wrap-anywhere after:absolute after:inset-0"
          >
            {coupon.code}
          </Link>
          {!coupon.isPublic && <p className="type-small text-ink-soft">Not shown in the shop</p>}
        </div>
        <div className="min-w-0 max-lg:order-1 max-lg:col-span-2">
          <p className="font-medium">{offerTitle(coupon)}</p>
          <p className="type-small text-ink-soft">
            {offerTerms(coupon)}
            {coupon.state === "PLANNED" && `, from ${formatDate(coupon.startsOn)}`}
          </p>
        </div>
        <p className="type-small tabular-nums max-lg:order-2 max-lg:col-span-2">
          Used {coupon.usedCount}
          {coupon.maxUses === null
            ? coupon.usedCount === 1
              ? " time"
              : " times"
            : ` of ${coupon.maxUses} times`}
        </p>
        <div className="text-right lg:text-left">
          <Badge tone={tone}>{label}</Badge>
        </div>
      </div>
      <ChevronRight aria-hidden className="size-5 shrink-0 text-ink-soft" />
    </li>
  );
}
