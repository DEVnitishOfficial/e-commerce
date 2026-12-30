import type { Metadata } from "next";
import { PasswordForm } from "@/features/account/password-form";

export const metadata: Metadata = { title: "Password" };

export default function PasswordPage() {
  return <PasswordForm />;
}
