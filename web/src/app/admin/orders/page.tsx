import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminSkeleton } from "@/features/admin/admin-frame";
import { ShopOrderList } from "@/features/admin/shop-order-list";

export const metadata: Metadata = { title: "Orders, shop admin" };

export default function AdminOrdersPage() {
  return (
    <Suspense fallback={<AdminSkeleton />}>
      <ShopOrderList />
    </Suspense>
  );
}
