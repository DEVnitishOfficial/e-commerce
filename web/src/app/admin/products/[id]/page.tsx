import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminSkeleton } from "@/features/admin/admin-frame";
import { EditProduct } from "@/features/admin/product-editor";

export const metadata: Metadata = { title: "Product, shop admin" };

export default function AdminProductPage({ params }: PageProps<"/admin/products/[id]">) {
  return (
    <Suspense fallback={<AdminSkeleton />}>
      {params.then(({ id }) => (
        <EditProduct key={id} id={id} />
      ))}
    </Suspense>
  );
}
