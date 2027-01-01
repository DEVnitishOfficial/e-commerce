import type { Metadata } from "next";
import { Suspense } from "react";
import { WishlistPage, WishlistPageSkeleton } from "@/features/wishlist/wishlist-page";

export const metadata: Metadata = { title: "My wishlist" };

export default function Page() {
  return (
    <Suspense fallback={<WishlistPageSkeleton />}>
      <WishlistPage />
    </Suspense>
  );
}
