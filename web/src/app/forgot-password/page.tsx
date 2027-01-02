import type { Metadata } from "next";
import { AuthPage } from "@/features/account/auth-page";
import { ForgotPasswordForm } from "@/features/account/forgot-password-form";

export const metadata: Metadata = { title: "Forgot your password?", robots: { index: false } };

export default function ForgotPasswordPage() {
  return (
    <AuthPage
      title="Forgot your password?"
      intro="Tell us your email address, and we send you a link for a new one."
    >
      <ForgotPasswordForm />
    </AuthPage>
  );
}
