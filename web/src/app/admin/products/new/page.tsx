import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminSkeleton } from "@/features/admin/admin-frame";
import { NewProduct } from "@/features/admin/product-editor";

export const metadata: Metadata = { title: "Add a product, shop admin" };

export default function AdminNewProductPage() {
  return (
    <Suspense fallback={<AdminSkeleton />}>
      <NewProduct />
    </Suspense>
  );
}
