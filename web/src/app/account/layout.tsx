import type { Metadata } from "next";
import { AccountFrame } from "@/features/account/account-frame";

export const metadata: Metadata = { robots: { index: false } };

export default function AccountLayout({ children }: LayoutProps<"/account">) {
  return (
    <div className="flex-1 bg-mist py-3 lg:py-4">
      <div className="page-gutter">
        <AccountFrame>{children}</AccountFrame>
      </div>
    </div>
  );
}
