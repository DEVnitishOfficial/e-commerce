import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthFormSkeleton, AuthPage } from "@/features/account/auth-page";
import { LoginForm } from "@/features/account/login-form";
import { safeNextPage } from "@/lib/next-page";
import type { LoginReason } from "@/lib/routes";

export const metadata: Metadata = { title: "Log in", robots: { index: false } };

const isReason = (value: unknown): value is LoginReason =>
  typeof value === "string" && Object.hasOwn(notes, value);

const notes: Record<LoginReason, string> = {
  bag: "Log in or create an account to go on. Your bag comes with you.",
  wishlist: "Log in and we will save it to your wishlist.",
  password: "Your new password is saved. Log in with it now.",
};

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <AuthPage title="Log in" intro="Welcome back. Log in to see your orders and check out faster.">
      <Suspense fallback={<AuthFormSkeleton />}>
        {searchParams.then(({ next, for: reason }) => (
          <LoginForm
            next={safeNextPage(next)}
            note={isReason(reason) ? notes[reason] : undefined}
          />
        ))}
      </Suspense>
    </AuthPage>
  );
}
