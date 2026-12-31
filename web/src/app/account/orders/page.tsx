import type { Metadata } from "next";
import { Suspense } from "react";
import { OrderList, OrderListSkeleton } from "@/features/orders/order-list";

export const metadata: Metadata = { title: "My orders" };

export default function OrdersPage() {
  return (
    <Suspense fallback={<OrderListSkeleton />}>
      <OrderList />
    </Suspense>
  );
}
