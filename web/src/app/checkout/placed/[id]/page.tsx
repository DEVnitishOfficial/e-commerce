import type { Metadata } from "next";
import { Suspense } from "react";
import { OrderPlaced, OrderPlacedSkeleton } from "@/features/checkout/order-placed";

export const metadata: Metadata = { title: "Order placed" };

export default function OrderPlacedPage({ params }: PageProps<"/checkout/placed/[id]">) {
  return (
    <div className="page-gutter flex-1 py-3 lg:py-4">
      <Suspense fallback={<OrderPlacedSkeleton />}>
        {params.then(({ id }) => (
          <OrderPlaced id={id} />
        ))}
      </Suspense>
    </div>
  );
}
