import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthFormSkeleton, AuthPage } from "@/features/account/auth-page";
import { SignupForm } from "@/features/account/signup-form";
import { safeNextPage } from "@/lib/next-page";

export const metadata: Metadata = { title: "Create an account", robots: { index: false } };

export default function SignupPage({ searchParams }: PageProps<"/signup">) {
  return (
    <AuthPage title="Create an account" intro="It takes a minute, and you can follow every order.">
      <Suspense fallback={<AuthFormSkeleton />}>
        {searchParams.then(({ next }) => (
          <SignupForm next={safeNextPage(next)} />
        ))}
      </Suspense>
    </AuthPage>
  );
}
