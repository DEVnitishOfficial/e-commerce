import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminSkeleton } from "@/features/admin/admin-frame";
import { ShopReturnDetails } from "@/features/admin/shop-return-details";

export const metadata: Metadata = { title: "Return, shop admin" };

export default function AdminReturnPage({ params }: PageProps<"/admin/returns/[id]">) {
  return (
    <Suspense fallback={<AdminSkeleton />}>
      {params.then(({ id }) => (
        <ShopReturnDetails key={id} id={id} />
      ))}
    </Suspense>
  );
}
