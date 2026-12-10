import { requireAdminUser } from "@/lib/admin/auth";
import type { ReactNode } from "react";
import { MentorshipNavigation } from "@/components/admin/mentorship-navigation";

export default async function MentorshipLayout({
  children,
}: {
  children: ReactNode;
}) {
  await requireAdminUser();
  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <MentorshipNavigation />
      {children}
    </div>
  );
}
