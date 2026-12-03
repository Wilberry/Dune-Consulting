import { formatClassTime } from "@/lib/mentorship/class-time";
import type { Metadata } from "next";
import { MemberNavigation } from "@/components/mentee/member-navigation";
import { ProgrammeCalendar } from "@/components/mentee/programme-calendar";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireActiveMentee } from "@/lib/mentorship/dashboard";
import {
  getJoinableClassIds,
  getProgrammeContent,
  getProgrammeTimeZone,
} from "@/lib/mentorship/programme";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Mentorship programme",
  robots: { index: false, follow: false },
};

const sections = {
  classes: "My classes",
  calendar: "Calendar",
  resources: "Learning resources",
  announcements: "Announcements",
} as const;

export default async function ProgrammePage({
  params,
  searchParams,
}: {
  searchParams: Promise<{ date?: string; view?: string; meeting?: string }>;
  params: Promise<{ section: string }>;
}) {
  const { section } = await params;
  if (
    section !== "calendar" &&
    section !== "classes" &&
    section !== "resources" &&
    section !== "announcements"
  )
    notFound();
  const calendarQuery = await searchParams;
  const { enrolment } = await requireActiveMentee();
  const content = await getProgrammeContent(enrolment.id, enrolment.cohortId);

  const joinable =
    section === "classes" || section === "calendar"
      ? await getJoinableClassIds(
          content.classes.filter((item) => item.online).map((item) => item.id),
        )
      : new Set<string>();

  return (
    <main id="main-content" className="bg-off-white min-h-screen px-4 py-8">
      <div className="mx-auto max-w-5xl space-y-6">
        <MemberNavigation current={`/dashboard/programme/${section}`} />
        <h1 className="text-navy text-3xl font-extrabold">
          {sections[section]}
        </h1>
        {section === "classes" && calendarQuery.meeting === "unavailable" && (
          <p role="status">
            The Teams meeting is unavailable. Check the class status and try
            again.
          </p>
        )}
        {section !== "calendar" && content[section].length === 0 && (
          <p className="text-muted">There are no {section} available yet.</p>
        )}
        {section === "calendar" && (
          <ProgrammeCalendar
            classes={content.classes}
            joinable={joinable}
            timezone={await getProgrammeTimeZone()}
            {...await searchParams}
          />
        )}
        {section === "classes" &&
          (["Upcoming classes", "Previous classes"] as const).map((label) => {
            const now = new Date().getTime();
            const classes = content.classes.filter(
              (item) =>
                Date.parse(item.ends_at) >= now ===
                (label === "Upcoming classes"),
            );
            return (
              classes.length > 0 && (
                <section key={label} className="space-y-3">
                  <h2 className="text-navy text-xl font-bold">{label}</h2>
                  {classes.map((item) => (
                    <article
                      key={item.id}
                      id={`class-${item.id}`}
                      className="space-y-2 rounded-xl border border-slate-200 bg-white p-5"
                    >
                      <h3 className="text-navy text-lg font-bold">
                        {item.title}
                      </h3>
                      <p className="capitalize">{item.status}</p>
                      <p>{item.description}</p>
                      <p>Facilitator {item.facilitator}</p>
                      {item.online &&
                        item.status !== "cancelled" &&
                        Date.parse(item.ends_at) > now &&
                        (joinable.has(item.id) ? (
                          <Link
                            className="text-navy font-semibold underline"
                            href={`/dashboard/programme/join/${item.id}`}
                            prefetch={false}
                          >
                            Join Microsoft Teams
                          </Link>
                        ) : (
                          <p className="text-muted text-sm">
                            Teams link pending.
                          </p>
                        ))}
                      <p>
                        {formatClassTime(item.starts_at, item.timezone)} to{" "}
                        {formatClassTime(item.ends_at, item.timezone)} (
                        {item.timezone})
                      </p>
                    </article>
                  ))}
                </section>
              )
            );
          })}
        {section === "resources" &&
          content.resources.map((item) => (
            <article
              key={item.id}
              className="space-y-2 rounded-xl border border-slate-200 bg-white p-5"
            >
              <p className="text-muted text-sm">{item.category}</p>
              <h2 className="text-navy text-lg font-bold">{item.title}</h2>
              <p>{item.description}</p>
              <a
                className="text-navy font-semibold underline"
                href={
                  item.external_url ??
                  `/dashboard/programme/download/${item.id}`
                }
                rel="noreferrer"
              >
                Open {item.title}
              </a>
            </article>
          ))}
        {section === "announcements" &&
          content.announcements.map((item) => (
            <article
              key={item.id}
              id={`announcement-${item.id}`}
              className="space-y-2 rounded-xl border border-slate-200 bg-white p-5"
            >
              <h2 className="text-navy text-lg font-bold">{item.title}</h2>
              <time dateTime={item.published_at}>
                {formatClassTime(item.published_at, "Africa/Lagos")}
              </time>
              <p className="whitespace-pre-wrap">{item.body}</p>
            </article>
          ))}
      </div>
    </main>
  );
}
