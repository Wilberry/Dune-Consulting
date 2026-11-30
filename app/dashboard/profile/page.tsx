import type { Metadata } from "next";
import { MemberNavigation } from "@/components/mentee/member-navigation";
import Link from "next/link";
import { MenteeProfileForm } from "@/components/mentee/mentee-profile-form";
import {
  getMenteeDashboardData,
  isActiveMentee,
} from "@/lib/mentorship/dashboard";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "My member profile",
  robots: { index: false, follow: false },
};

export default async function MemberProfilePage() {
  const dashboard = await getMenteeDashboardData();
  const { user, enrolment, linkedApplication } = dashboard;
  return (
    <main id="main-content" className="bg-off-white min-h-screen px-4 py-8">
      <div className="mx-auto max-w-3xl space-y-5">
        <MemberNavigation
          current="/dashboard/profile"
          active={isActiveMentee(dashboard)}
        />
        <h1 className="text-navy text-3xl font-extrabold">My profile</h1>
        <div className="border-line space-y-5 rounded-xl border bg-white p-5">
          <dl className="grid gap-3 sm:grid-cols-2">
            <div>
              <dt className="font-semibold">Name</dt>
              <dd>{user?.fullName ?? "No display name"}</dd>
            </div>
            <div>
              <dt className="font-semibold">Email</dt>
              <dd>
                {user?.email ?? "Unavailable"}{" "}
                {user?.emailVerified ? "(verified)" : "(unverified)"}
              </dd>
            </div>
            <div>
              <dt className="font-semibold">Membership status</dt>
              <dd className="capitalize">
                {enrolment?.status ?? linkedApplication?.status ?? "Not linked"}
              </dd>
            </div>
            <div>
              <dt className="font-semibold">Package</dt>
              <dd>
                {enrolment?.package ??
                  linkedApplication?.selectedPackage ??
                  "Unavailable"}
              </dd>
            </div>
            <div>
              <dt className="font-semibold">Cohort</dt>
              <dd>{enrolment?.cohortName ?? "Not assigned"}</dd>
            </div>
          </dl>
          {enrolment && <MenteeProfileForm name={user?.fullName ?? null} />}
          <Link
            href="/dashboard/update-password"
            className="text-navy inline-block font-semibold underline"
          >
            Change password
          </Link>
        </div>
      </div>
    </main>
  );
}
