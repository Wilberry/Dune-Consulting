import type { Metadata } from "next";
import { UpdatePasswordForm } from "@/components/admin/update-password-form";

export const metadata: Metadata = {
  title: "Update member password",
  robots: { index: false, follow: false },
};

export default function MemberPasswordPage() {
  return (
    <main id="main-content">
      <UpdatePasswordForm member />
    </main>
  );
}
