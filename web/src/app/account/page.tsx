import type { Metadata } from "next";
import { ProfileForm } from "@/features/account/profile-form";

export const metadata: Metadata = { title: "My profile" };

export default function AccountPage() {
  return <ProfileForm />;
}
