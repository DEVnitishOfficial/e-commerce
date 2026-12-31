import type { Metadata } from "next";
import { Suspense } from "react";
import { OrderDetails, OrderSkeleton } from "@/features/orders/order-details";

export const metadata: Metadata = { title: "Your order" };

export default function OrderPage({ params }: PageProps<"/account/orders/[id]">) {
  return (
    <Suspense fallback={<OrderSkeleton />}>
      {params.then(({ id }) => (
        <OrderDetails id={id} />
      ))}
    </Suspense>
  );
}
