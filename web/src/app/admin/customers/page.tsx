import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminSkeleton } from "@/features/admin/admin-frame";
import { CustomerList } from "@/features/admin/customer-list";

export const metadata: Metadata = { title: "Customers, shop admin" };

export default function AdminCustomerListPage() {
  return (
    <Suspense fallback={<AdminSkeleton />}>
      <CustomerList />
    </Suspense>
  );
}
