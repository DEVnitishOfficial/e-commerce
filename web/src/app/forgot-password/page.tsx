import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthFormSkeleton, AuthPage } from "@/features/account/auth-page";
import { ForgotPasswordForm } from "@/features/account/forgot-password-form";
import { safeNextPage } from "@/lib/next-page";

export const metadata: Metadata = { title: "Forgot your password?", robots: { index: false } };

export default function ForgotPasswordPage({ searchParams }: PageProps<"/forgot-password">) {
  return (
    <AuthPage
      title="Forgot your password?"
      intro="Tell us your email address, and we send you a link for a new one."
    >
      <Suspense fallback={<AuthFormSkeleton />}>
        {searchParams.then(({ next }) => (
          <ForgotPasswordForm next={safeNextPage(next)} />
        ))}
      </Suspense>
    </AuthPage>
  );
}
