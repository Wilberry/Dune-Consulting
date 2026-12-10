import { mentorshipPlan } from "@/lib/mentorship/plans";
import type { Metadata } from "next";
import { MenteeLoginForm } from "@/components/mentee/mentee-login-form";

export const metadata: Metadata = {
  title: "Mentee account access",
  robots: { index: false, follow: false },
};

export default async function DashboardLoginPage({
  searchParams,
}: {
  searchParams: Promise<{
    mode?: string;
    verification?: string;
    plan?: string;
  }>;
}) {
  const { mode, verification, plan } = await searchParams;
  return (
    <MenteeLoginForm
      initialPlan={mentorshipPlan.safeParse(plan).data}
      initialMode={mode === "signup" ? "signup" : "signin"}
      verificationFailed={verification === "invalid"}
    />
  );
}
