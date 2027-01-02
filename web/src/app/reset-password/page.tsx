import type { Metadata } from "next";
import { AuthPage } from "@/features/account/auth-page";
import { ResetPasswordForm } from "@/features/account/reset-password-form";

export const metadata: Metadata = { title: "Choose a new password", robots: { index: false } };

export default function ResetPasswordPage() {
  return (
    <AuthPage
      title="Choose a new password"
      intro="After this, every phone and computer is logged out of your account."
    >
      <ResetPasswordForm />
    </AuthPage>
  );
}
