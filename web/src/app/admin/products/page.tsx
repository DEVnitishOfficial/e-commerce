import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminSkeleton } from "@/features/admin/admin-frame";
import { ShopProductList } from "@/features/admin/shop-product-list";

export const metadata: Metadata = { title: "Products, shop admin" };

export default function AdminProductListPage() {
  return (
    <Suspense fallback={<AdminSkeleton />}>
      <ShopProductList />
    </Suspense>
  );
}
