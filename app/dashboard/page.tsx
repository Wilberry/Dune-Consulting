import { formatClassTime } from "@/lib/mentorship/class-time";
import { getProgrammeContent } from "@/lib/mentorship/programme";
import { createClient } from "@/lib/supabase/server";
import Link from "next/link";
import { MemberWorkspace } from "@/components/mentee/member-workspace";
import type { Metadata } from "next";
import { MenteeClaimForm } from "@/components/mentee/mentee-claim-form";
import {
  ArrowRight,
  Bell,
  BookOpen,
  CalendarDays,
  GraduationCap,
} from "lucide-react";
import {
  getMenteeDashboardData,
  isActiveMentee,
} from "@/lib/mentorship/dashboard";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Mentee dashboard",
  robots: { index: false, follow: false },
};

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ membership?: string }>;
}) {
  const dashboard = await getMenteeDashboardData();
  const displayName = dashboard.user?.fullName?.trim().split(/\s+/)[0];
  const currentStatus = dashboard.enrolment?.status || "Not enrolled";

  const active = isActiveMentee(dashboard);
  const justActivated =
    active && (await searchParams).membership === "activated";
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
  const nextClass = summary?.classes[0];
  return (
    <MemberWorkspace
      current="/dashboard"
      active={active}
      unread={summary?.unread}
    >
      <header className="dune-dashboard-hero relative isolate overflow-hidden rounded-3xl p-6 text-white sm:p-9">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-32 -right-16 size-80 rounded-full border-[48px] border-white/5"
        />
        <div className="relative">
          <p className="text-amber text-sm font-semibold">
            Mentorship programme
          </p>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight break-words sm:text-4xl">
            {displayName ? `Welcome back, ${displayName}` : "Welcome back"}
          </h1>
          <p className="mt-3 max-w-lg text-sm leading-6 text-white/75">
            {active
              ? "Find your upcoming classes, programme updates and learning resources."
              : "Check your membership status and view your account details."}
          </p>
          {active && (
            <Link
              href="/dashboard/programme/calendar"
              className="bg-amber text-deep-navy hover:bg-amber-hover dune-button mt-5 inline-flex min-h-11 items-center gap-2 rounded-lg px-4 text-sm font-bold"
            >
              <CalendarDays size={17} aria-hidden="true" /> View calendar
            </Link>
          )}
        </div>
      </header>

      {justActivated && (
        <p
          role="status"
          className="mb-6 rounded-lg border border-green-200 bg-green-50 p-4 text-green-800"
        >
          Your enrolment is linked and programme access is active.
        </p>
      )}

      {!dashboard.linkedApplication ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 shadow-sm">
          <h2 className="text-navy text-xl font-bold">
            No linked enrolment yet
          </h2>
          <p className="text-muted mt-3 max-w-2xl text-sm leading-6">
            Your account does not have a linked enrolment. Contact Dune
            Consulting if you need help with an existing account.
          </p>
          <div className="mt-6 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700">
            <p className="font-semibold text-slate-900">Current account</p>
            <p className="mt-2">
              {dashboard.user?.email || "No email on file"}
            </p>
          </div>
          <details className="mt-5">
            <summary className="text-navy cursor-pointer text-sm font-semibold">
              I already have an invitation code
            </summary>
            <MenteeClaimForm />
          </details>
        </div>
      ) : !dashboard.enrolment ? (
        <section className="rounded-2xl border border-slate-300 bg-white p-8 shadow-sm">
          <h2 className="text-navy text-xl font-bold">Application status</h2>
          <p className="text-muted mt-3 text-sm leading-6">
            Your linked application is currently{" "}
            <strong className="capitalize">
              {dashboard.linkedApplication.status ?? "under review"}
            </strong>
            . Programme access is unavailable until the team confirms an active
            enrolment. Please contact Dune Consulting if you need help.
          </p>
          <p className="text-muted mt-4 text-sm">
            Package:{" "}
            {dashboard.linkedApplication.selectedPackage ?? "Not recorded"}
          </p>
        </section>
      ) : (
        <div className="grid gap-5 xl:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)]">
          <div className="min-w-0 space-y-5">
            {summary && (
              <section
                className="border-line rounded-2xl border bg-white p-5 shadow-sm sm:p-6"
                aria-labelledby="upcoming-classes"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h2
                    id="upcoming-classes"
                    className="text-navy text-xl font-bold"
                  >
                    Upcoming classes
                  </h2>
                  <Link
                    href="/dashboard/programme/classes"
                    className="text-navy inline-flex min-h-9 items-center gap-1 text-sm font-semibold hover:underline"
                  >
                    My classes <ArrowRight size={15} aria-hidden="true" />
                  </Link>
                </div>
                {nextClass ? (
                  <>
                    <Link
                      href={`/dashboard/programme/classes#class-${nextClass.id}`}
                      className="border-amber/35 bg-amber/10 hover:border-amber mt-3 flex items-start gap-4 rounded-xl border p-4"
                    >
                      <span className="text-navy rounded-lg bg-white p-2">
                        <GraduationCap size={21} aria-hidden="true" />
                      </span>
                      <span className="min-w-0">
                        <span className="text-amber-text block text-xs font-bold">
                          Next class
                        </span>
                        <span className="text-navy mt-1 block text-lg font-extrabold break-words">
                          {nextClass.title}
                        </span>
                        <span className="text-muted mt-1 block text-sm">
                          {formatClassTime(
                            nextClass.starts_at,
                            nextClass.timezone,
                          )}{" "}
                          ({nextClass.timezone})
                        </span>
                      </span>
                    </Link>
                    {summary.classes.length > 1 && (
                      <ul className="divide-line mt-2 divide-y">
                        {summary.classes.slice(1).map((item) => (
                          <li key={item.id} className="py-3">
                            <Link
                              className="text-navy font-semibold hover:underline"
                              href={`/dashboard/programme/classes#class-${item.id}`}
                            >
                              {item.title}
                            </Link>
                            <p className="text-muted mt-1 text-sm">
                              {formatClassTime(item.starts_at, item.timezone)} (
                              {item.timezone})
                            </p>
                          </li>
                        ))}
                      </ul>
                    )}
                  </>
                ) : (
                  <p className="text-muted bg-off-white mt-4 rounded-xl p-4 text-sm">
                    No upcoming classes are scheduled for you.
                  </p>
                )}
              </section>
            )}
            <section
              className="border-line rounded-2xl border bg-white p-5 shadow-sm sm:p-6"
              aria-labelledby="membership-summary"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2
                  id="membership-summary"
                  className="text-navy text-xl font-bold"
                >
                  Your membership
                </h2>
                <span
                  className={`rounded-full px-3 py-1 text-xs font-semibold capitalize ${active ? "bg-green-50 text-green-800" : "bg-off-white text-navy"}`}
                >
                  {currentStatus}
                </span>
              </div>
              <dl className="border-line mt-4 grid gap-4 border-t pt-4 sm:grid-cols-2">
                <div>
                  <dt className="text-muted text-sm">Package</dt>
                  <dd className="text-navy mt-1 font-semibold">
                    {enrolment?.package ??
                      dashboard.linkedApplication.selectedPackage ??
                      "Not recorded"}
                  </dd>
                </div>
                <div>
                  <dt className="text-muted text-sm">Cohort</dt>
                  <dd className="text-navy mt-1 font-semibold">
                    {enrolment?.cohortName || "Not assigned"}
                  </dd>
                </div>
              </dl>
              {!active && (
                <p className="text-muted mt-4 text-sm">
                  Programme content is available to verified members with an
                  active enrolment.
                </p>
              )}
            </section>
          </div>
          {summary && (
            <div className="min-w-0 space-y-5">
              <section
                className="border-line rounded-2xl border bg-white p-5 shadow-sm"
                aria-labelledby="announcements"
              >
                <div className="flex items-center gap-2">
                  <Bell
                    size={18}
                    className="text-amber-text"
                    aria-hidden="true"
                  />
                  <h2
                    id="announcements"
                    className="text-navy text-lg font-bold"
                  >
                    Recent announcements
                  </h2>
                </div>
                {!summary.announcements.length ? (
                  <p className="text-muted mt-3 text-sm">
                    No announcements yet.
                  </p>
                ) : (
                  <ul className="divide-line mt-2 divide-y">
                    {summary.announcements.map((item) => (
                      <li key={item.id} className="py-3">
                        <Link
                          className="text-navy text-sm font-semibold hover:underline"
                          href={`/dashboard/programme/announcements#announcement-${item.id}`}
                        >
                          {item.title}
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
              <Link
                href="/dashboard/programme/resources"
                className="border-line text-navy hover:border-amber flex min-h-14 items-center gap-3 rounded-2xl border bg-white px-5 py-3 text-sm font-bold shadow-sm"
              >
                <BookOpen
                  size={18}
                  className="text-amber-text"
                  aria-hidden="true"
                />
                Learning resources
                <ArrowRight size={16} className="ml-auto" aria-hidden="true" />
              </Link>
            </div>
          )}
        </div>
      )}
    </MemberWorkspace>
  );
}
