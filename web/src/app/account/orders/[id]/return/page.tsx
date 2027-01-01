import type { Metadata } from "next";
import { Suspense } from "react";
import { ReturnPage, ReturnSkeleton } from "@/features/returns/return-page";

export const metadata: Metadata = { title: "Return or replace items" };

export default function ReturnItemsPage({ params }: PageProps<"/account/orders/[id]/return">) {
  return (
    <Suspense fallback={<ReturnSkeleton />}>
      {params.then(({ id }) => (
        <ReturnPage key={id} id={id} />
      ))}
    </Suspense>
  );
}
