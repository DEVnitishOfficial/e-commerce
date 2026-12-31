import type { Metadata } from "next";

export const metadata: Metadata = { robots: { index: false } };

export default function CheckoutLayout({ children }: LayoutProps<"/checkout">) {
  return <div className="flex flex-1 flex-col bg-mist">{children}</div>;
}
