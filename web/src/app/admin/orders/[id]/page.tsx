import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminSkeleton } from "@/features/admin/admin-frame";
import { ShopOrderDetails } from "@/features/admin/shop-order-details";

export const metadata: Metadata = { title: "Order, shop admin" };

export default function AdminOrderPage({ params }: PageProps<"/admin/orders/[id]">) {
  return (
    <Suspense fallback={<AdminSkeleton />}>
      {params.then(({ id }) => (
        <ShopOrderDetails key={id} id={id} />
      ))}
    </Suspense>
  );
}
