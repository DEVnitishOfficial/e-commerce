import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminSkeleton } from "@/features/admin/admin-frame";
import { ShopReturnList } from "@/features/admin/shop-return-list";

export const metadata: Metadata = { title: "Returns, shop admin" };

export default function AdminReturnsPage() {
  return (
    <Suspense fallback={<AdminSkeleton />}>
      <ShopReturnList />
    </Suspense>
  );
}
