import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminSkeleton } from "@/features/admin/admin-frame";
import { CouponList } from "@/features/admin/coupon-list";

export const metadata: Metadata = { title: "Coupons, shop admin" };

export default function AdminCouponListPage() {
  return (
    <Suspense fallback={<AdminSkeleton />}>
      <CouponList />
    </Suspense>
  );
}
