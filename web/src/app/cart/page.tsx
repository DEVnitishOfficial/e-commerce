import type { Metadata } from "next";
import { BagPage } from "@/features/bag/bag-page";

export const metadata: Metadata = { title: "Shopping bag", robots: { index: false } };

export default function CartPage() {
  return (
    <div className="flex flex-1 flex-col bg-mist">
      <BagPage />
    </div>
  );
}
