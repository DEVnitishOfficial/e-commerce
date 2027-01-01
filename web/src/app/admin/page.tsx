import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminSkeleton } from "@/features/admin/admin-frame";
import { ShopDashboard } from "@/features/admin/shop-dashboard";

export const metadata: Metadata = { title: "Dashboard, shop admin" };

export default function AdminPage() {
  return (
    <Suspense fallback={<AdminSkeleton />}>
      <ShopDashboard />
    </Suspense>
  );
}
