import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminSkeleton } from "@/features/admin/admin-frame";
import { EditCoupon } from "@/features/admin/coupon-editor";

export const metadata: Metadata = { title: "Coupon, shop admin" };

export default function AdminCouponPage({ params }: PageProps<"/admin/coupons/[id]">) {
  return (
    <Suspense fallback={<AdminSkeleton />}>
      {params.then(({ id }) => (
        <EditCoupon key={id} id={id} />
      ))}
    </Suspense>
  );
}
