import type { Metadata } from "next";
import { Suspense } from "react";
import { AccountFrame, FrameSkeleton } from "@/features/account/account-frame";

export const metadata: Metadata = { robots: { index: false } };

export default function AccountLayout({ children }: LayoutProps<"/account">) {
  return (
    <div className="flex-1 bg-mist py-3 lg:py-4">
      <div className="page-gutter">
        {/* The frame needs the page's address, which is only known at the request when it has an id in it. */}
        <Suspense fallback={<FrameSkeleton />}>
          <AccountFrame>{children}</AccountFrame>
        </Suspense>
      </div>
    </div>
  );
}
