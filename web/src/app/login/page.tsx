import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthFormSkeleton, AuthPage } from "@/features/account/auth-page";
import { LoginForm } from "@/features/account/login-form";
import { safeNextPage } from "@/lib/next-page";

export const metadata: Metadata = { title: "Log in", robots: { index: false } };

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <AuthPage title="Log in" intro="Welcome back. Log in to see your orders and check out faster.">
      <Suspense fallback={<AuthFormSkeleton />}>
        {searchParams.then(({ next, for: reason }) => (
          <LoginForm
            next={safeNextPage(next)}
            note={reason === "bag" ? "Log in and we will put it in your bag." : undefined}
          />
        ))}
      </Suspense>
    </AuthPage>
  );
}
