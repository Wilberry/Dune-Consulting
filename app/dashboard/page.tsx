import {
  getProgrammeContent,
  formatClassTime,
} from "@/lib/mentorship/programme";
import { createClient } from "@/lib/supabase/server";
import Link from "next/link";
import type { Metadata } from "next";
import { logoutMentee } from "@/app/dashboard/actions";
import { MenteeClaimForm } from "@/components/mentee/mentee-claim-form";
import { MenteeProfileForm } from "@/components/mentee/mentee-profile-form";
import {
  getMenteeDashboardData,
  isActiveMentee,
} from "@/lib/mentorship/dashboard";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Mentee dashboard",
  robots: { index: false, follow: false },
};

export default async function DashboardPage() {
  const dashboard = await getMenteeDashboardData();
  const displayName =
    dashboard.user?.fullName || dashboard.user?.email || "Mentee";
  const currentStatus = dashboard.enrolment?.status || "Not enrolled";

  const active = isActiveMentee(dashboard);
  const enrolment = dashboard.enrolment;
  const summary =
    active && enrolment
      ? await (async () => {
          const supabase = await createClient();
          const [content, notifications] = await Promise.all([
            getProgrammeContent(enrolment.id, enrolment.cohortId),
            supabase
              .from("mentorship_notifications")
              .select("id", { count: "exact", head: true })
              .eq("enrolment_id", enrolment.id)
              .is("read_at", null),
          ]);
          if (notifications.error)
            throw new Error("Notifications could not be loaded.");
          return {
            classes: content.classes
              .filter(
                (item) =>
                  item.status !== "cancelled" &&
                  Date.parse(item.starts_at) >= Date.now(),
              )
              .slice(0, 3),
            announcements: content.announcements.slice(0, 3),
            unread: notifications.count ?? 0,
          };
        })()
      : null;
  return (
    <main
      id="main-content"
      className="bg-off-white min-h-screen px-4 py-8 sm:px-6 lg:px-8"
    >
      <div className="mx-auto max-w-6xl">
        <div className="mb-8 flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-amber-text text-xs font-extrabold tracking-[0.16em] uppercase">
              Mentee dashboard
            </p>
            <h1 className="text-navy mt-2 text-3xl font-extrabold">
              Welcome back, {displayName}
            </h1>
          </div>
          <div className="flex items-center gap-4">
            <Link
              className="text-navy text-sm font-semibold underline"
              href="/dashboard/profile"
            >
              My profile
            </Link>
            <form action={logoutMentee}>
              <button
                type="submit"
                className="bg-navy hover:bg-deep-navy rounded-lg px-4 py-2.5 text-sm font-bold text-white"
              >
                Logout
              </button>
            </form>
          </div>
        </div>

        {!dashboard.linkedApplication ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 shadow-sm">
            <h2 className="text-navy text-xl font-bold">
              No linked enrolment yet
            </h2>
            <p className="text-muted mt-3 max-w-2xl text-sm leading-6">
              Your account does not have a linked enrolment. Once the team
              accepts your application, a staff member can provide you with a
              private invitation code to link it securely. Matching an email
              address alone never grants access.
            </p>
            <div className="mt-6 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700">
              <p className="font-semibold text-slate-900">Current account</p>
              <p className="mt-2">
                {dashboard.user?.email || "No email on file"}
              </p>
            </div>
            <MenteeClaimForm />
          </div>
        ) : !dashboard.enrolment ? (
          <section className="rounded-2xl border border-slate-300 bg-white p-8 shadow-sm">
            <h2 className="text-navy text-xl font-bold">Application status</h2>
            <p className="text-muted mt-3 text-sm leading-6">
              Your linked application is currently{" "}
              <strong className="capitalize">
                {dashboard.linkedApplication.status ?? "under review"}
              </strong>
              . Programme access is unavailable until the team confirms an
              active enrolment. Please contact Dune Consulting if you need help.
            </p>
            <p className="text-muted mt-4 text-sm">
              Package:{" "}
              {dashboard.linkedApplication.selectedPackage ?? "Not recorded"}
            </p>
          </section>
        ) : (
          <div className="grid gap-6 lg:grid-cols-[1.5fr_1fr]">
            <div className="space-y-6">
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                  <p className="text-muted text-xs font-bold tracking-[0.12em] uppercase">
                    Package
                  </p>
                  <p className="text-navy mt-3 text-xl font-extrabold">
                    {dashboard.linkedApplication.selectedPackage ||
                      "Package not recorded"}
                  </p>
                </div>
                <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                  <p className="text-muted text-xs font-bold tracking-[0.12em] uppercase">
                    Status
                  </p>
                  <p className="text-navy mt-3 text-xl font-extrabold capitalize">
                    {currentStatus}
                  </p>
                </div>
                <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                  <p className="text-muted text-xs font-bold tracking-[0.12em] uppercase">
                    Cohort
                  </p>
                  <p className="text-navy mt-3 text-base font-extrabold">
                    {dashboard.enrolment.cohortName || "Not assigned"}
                  </p>
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <h2 className="text-navy text-xl font-extrabold">
                  Programme overview
                </h2>
                {active ? (
                  <nav
                    aria-label="Member programme"
                    className="text-navy mt-3 flex flex-wrap gap-4 text-sm font-semibold"
                  >
                    <Link
                      className="underline"
                      href="/dashboard/programme/classes"
                    >
                      My classes
                    </Link>
                    <Link
                      className="underline"
                      href="/dashboard/programme/calendar"
                    >
                      Calendar
                    </Link>
                    <Link
                      className="underline"
                      href="/dashboard/programme/resources"
                    >
                      Learning resources
                    </Link>
                    <Link
                      className="underline"
                      href="/dashboard/programme/announcements"
                    >
                      Announcements
                    </Link>
                    <Link className="underline" href="/dashboard/notifications">
                      Notifications
                      {summary?.unread ? ` (${summary.unread})` : ""}
                    </Link>
                  </nav>
                ) : (
                  <p className="text-muted mt-2 text-sm">
                    Programme content is available to verified members with an
                    active enrolment.
                  </p>
                )}
              </div>
              {summary && (
                <div className="grid gap-4 sm:grid-cols-2">
                  <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                    <h2 className="text-navy text-lg font-bold">
                      Upcoming classes
                    </h2>
                    {!summary.classes.length && (
                      <p className="text-muted mt-2">No upcoming classes.</p>
                    )}
                    <ul className="mt-2 space-y-2">
                      {summary.classes.map((item) => (
                        <li key={item.id}>
                          <Link
                            className="text-navy font-semibold underline"
                            href={`/dashboard/programme/classes#class-${item.id}`}
                          >
                            {item.title}
                          </Link>
                          <p className="text-muted text-sm">
                            {formatClassTime(item.starts_at, item.timezone)} (
                            {item.timezone})
                          </p>
                        </li>
                      ))}
                    </ul>
                  </section>
                  <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                    <h2 className="text-navy text-lg font-bold">
                      Recent announcements
                    </h2>
                    {!summary.announcements.length && (
                      <p className="text-muted mt-2">No announcements yet.</p>
                    )}
                    <ul className="mt-2 space-y-2">
                      {summary.announcements.map((item) => (
                        <li key={item.id}>
                          <Link
                            className="text-navy font-semibold underline"
                            href={`/dashboard/programme/announcements#announcement-${item.id}`}
                          >
                            {item.title}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </section>
                </div>
              )}
            </div>

            <aside className="space-y-6">
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <h2 className="text-navy text-lg font-extrabold">Profile</h2>
                <dl className="mt-4 space-y-3 text-sm">
                  <div>
                    <dt className="text-muted font-semibold">Name</dt>
                    <dd className="text-navy mt-1 font-medium">
                      {displayName}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-muted font-semibold">Account email</dt>
                    <dd className="text-navy mt-1 font-medium">
                      {dashboard.user?.email || "Not available"}
                      {dashboard.user?.emailVerified
                        ? " (verified)"
                        : " (not verified)"}
                    </dd>
                  </div>
                </dl>
                <Link
                  className="text-navy mt-4 inline-block text-sm font-semibold underline"
                  href="/dashboard/update-password"
                >
                  Change password
                </Link>
                <MenteeProfileForm name={dashboard.user?.fullName ?? null} />
              </div>
            </aside>
          </div>
        )}
      </div>
    </main>
  );
}
