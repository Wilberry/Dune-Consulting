import type { Metadata } from "next";
import { ForgotPasswordForm } from "@/components/admin/forgot-password-form";

export const metadata: Metadata = {
  title: "Reset member password",
  robots: { index: false, follow: false },
};

export default function MemberPasswordPage() {
  return (
    <main id="main-content">
      <ForgotPasswordForm member />
    </main>
  );
}
