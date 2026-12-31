import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminFrame, AdminSkeleton } from "@/features/admin/admin-frame";

export const metadata: Metadata = { robots: { index: false } };

export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return (
    <div className="flex-1 bg-mist py-3 lg:py-4">
      <div className="page-gutter">
        <Suspense fallback={<AdminSkeleton />}>
          <AdminFrame>{children}</AdminFrame>
        </Suspense>
      </div>
    </div>
  );
}
