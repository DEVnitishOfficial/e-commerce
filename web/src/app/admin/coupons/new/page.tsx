import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminSkeleton } from "@/features/admin/admin-frame";
import { NewCoupon } from "@/features/admin/coupon-editor";

export const metadata: Metadata = { title: "Add a coupon, shop admin" };

export default function AdminNewCouponPage() {
  return (
    <Suspense fallback={<AdminSkeleton />}>
      <NewCoupon />
    </Suspense>
  );
}
