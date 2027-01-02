import type { Metadata } from "next";
import { AuthPage } from "@/features/account/auth-page";
import { ConfirmEmail } from "@/features/account/confirm-email";

export const metadata: Metadata = { title: "Your email address", robots: { index: false } };

export default function ConfirmEmailPage() {
  return (
    <AuthPage
      title="Your email address"
      intro="So that every message about your orders reaches you."
    >
      <ConfirmEmail />
    </AuthPage>
  );
}
