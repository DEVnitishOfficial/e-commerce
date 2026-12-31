import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminSkeleton } from "@/features/admin/admin-frame";
import { ShopReviews } from "@/features/admin/shop-reviews";

export const metadata: Metadata = { title: "Reviews, shop admin" };

export default function AdminReviewsPage() {
  return (
    <Suspense fallback={<AdminSkeleton />}>
      <ShopReviews />
    </Suspense>
  );
}
