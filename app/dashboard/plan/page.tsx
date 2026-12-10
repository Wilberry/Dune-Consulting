import type { Metadata } from "next";
import { MemberWorkspace } from "@/components/mentee/member-workspace";
import { PlanUpgradeForm } from "@/components/mentee/plan-upgrade-form";
import { requireActiveMentee } from "@/lib/mentorship/dashboard";
import { upgradeMyMentorshipPlan } from "../actions";

export const metadata: Metadata = {
  title: "My mentorship plan",
  robots: { index: false, follow: false },
};

export default async function MyPlan() {
  const { enrolment } = await requireActiveMentee();
  return (
    <MemberWorkspace current="/dashboard/plan">
      <h1 className="text-navy text-3xl font-extrabold">My plan</h1>
      <section
        className="border-line max-w-2xl space-y-4 rounded-2xl border bg-white p-5 sm:p-7"
        aria-labelledby="current-plan"
      >
        <h2 id="current-plan" className="text-navy text-xl font-bold">
          {enrolment.package ?? "Plan pending"}
        </h2>
        <p className="text-muted text-sm">
          Upgrades take effect immediately. No payment is collected. Your
          existing cohort stays assigned until programme staff make a change.
        </p>
        <PlanUpgradeForm
          current={enrolment.package}
          action={upgradeMyMentorshipPlan}
        />
      </section>
    </MemberWorkspace>
  );
}
