import Link from "next/link";
import { updateMentorshipStatus } from "@/app/admin/(dashboard)/mentorship/actions";
import { MentorshipInvitation } from "@/components/admin/mentorship-invitation";
import { requireAdminUser } from "@/lib/admin/auth";
import {
  getMentorshipApplications,
  type MentorshipApplicationStatus,
} from "@/lib/admin/mentorship";

const statuses: { value: MentorshipApplicationStatus; label: string }[] = [
  { value: "new", label: "New" },
  { value: "reviewing", label: "Reviewing" },
  { value: "accepted", label: "Accepted" },
  { value: "declined", label: "Declined" },
];

function formatDate(value: string) {
  return new Intl.DateTimeFormat("en-NG", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

export default async function AdminMentorshipPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  await requireAdminUser();
  const { status } = await searchParams;
  const filter = statuses.find((item) => item.value === status)?.value;

  let applications: Awaited<ReturnType<typeof getMentorshipApplications>> = [];
  let loadError = false;

  try {
    applications = await getMentorshipApplications(filter);
  } catch {
    loadError = true;
  }

  return (
    <div className="mx-auto max-w-7xl">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-navy mt-2 text-3xl font-extrabold">
            Mentorship Applications
          </h1>
          <p className="text-muted mt-3 max-w-3xl leading-7">
            Review HSE Mentorship Program applications and keep each
            candidate&apos;s progress status current.
          </p>
        </div>
        <div className="border-line rounded-lg border bg-white px-4 py-3 text-sm">
          <span className="text-muted">Applications shown</span>{" "}
          <strong className="text-navy">{applications.length}</strong>
        </div>
      </div>

      <nav
        aria-label="Application status filter"
        className="border-line mt-5 flex flex-wrap gap-1.5 rounded-xl border bg-white p-2"
      >
        {[{ value: "", label: "All applications" }, ...statuses].map(
          ({ value, label }) => (
            <Link
              key={value}
              href={value ? `?status=${value}` : "/admin/mentorship"}
              aria-current={(filter ?? "") === value ? "page" : undefined}
              className="text-navy hover:bg-off-white aria-[current=page]:bg-amber/20 inline-flex min-h-10 items-center rounded-lg px-3 text-sm font-semibold"
            >
              {label}
            </Link>
          ),
        )}
      </nav>

      {loadError ? (
        <div
          className="mt-8 rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-800"
          role="alert"
        >
          Mentorship applications could not be loaded. Check the Supabase
          connection and try again.
        </div>
      ) : applications.length === 0 ? (
        <div className="border-line mt-8 rounded-xl border bg-white p-8 text-center">
          <h2 className="text-navy text-lg font-bold">
            {filter
              ? "No applications match this status"
              : "No applications yet"}
          </h2>
          <p className="text-muted mt-2 text-sm">
            New mentorship applications will appear here after they are recorded
            from the public programme page.
          </p>
        </div>
      ) : (
        <div className="mt-8 space-y-5">
          {applications.map((application) => (
            <article
              key={application.id}
              className="border-line rounded-xl border bg-white p-5 shadow-sm sm:p-6"
            >
              <div className="flex flex-col gap-5 xl:flex-row xl:items-start xl:justify-between">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-3">
                    <h2 className="text-navy text-xl font-extrabold">
                      {application.name}
                    </h2>
                    <span className="bg-off-white text-navy rounded-full px-3 py-1 text-xs font-bold capitalize">
                      {application.status}
                    </span>
                  </div>
                  <p className="text-muted mt-1 text-sm">
                    {application.directRegistration
                      ? "Registered directly"
                      : "Application received"}{" "}
                    · {formatDate(application.createdAt)}
                  </p>

                  <dl className="mt-5 grid gap-x-8 gap-y-4 text-sm sm:grid-cols-2 lg:grid-cols-3">
                    <div>
                      <dt className="text-muted font-semibold">Email</dt>
                      <dd className="mt-1">
                        <a
                          href={`mailto:${application.email}`}
                          className="text-navy decoration-amber font-semibold underline decoration-2 underline-offset-4"
                        >
                          {application.email}
                        </a>
                      </dd>
                    </div>
                    <div>
                      <dt className="text-muted font-semibold">Phone</dt>
                      <dd className="text-navy mt-1 font-semibold">
                        {application.phone}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-muted font-semibold">Current role</dt>
                      <dd className="text-navy mt-1">
                        {application.professionalRole || "Not provided"}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-muted font-semibold">
                        Selected package
                      </dt>
                      <dd className="text-navy mt-1">
                        {application.selectedPackage || "Not recorded"}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-muted font-semibold">
                        Experience level
                      </dt>
                      <dd className="text-navy mt-1">
                        {application.experienceLevel || "Not provided"}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-muted font-semibold">
                        Education / qualifications
                      </dt>
                      <dd className="text-navy mt-1">
                        {application.education || "Not provided"}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-muted font-semibold">Last updated</dt>
                      <dd className="text-navy mt-1">
                        {formatDate(application.updatedAt)}
                      </dd>
                    </div>
                  </dl>

                  <details className="border-line bg-off-white mt-4 rounded-lg border p-3">
                    <summary className="text-navy cursor-pointer text-sm font-semibold">
                      Application statements
                    </summary>
                    <div className="mt-3 grid gap-4 sm:grid-cols-2">
                      <div>
                        <h3 className="text-navy text-sm font-bold">
                          Reason for applying
                        </h3>
                        <p className="text-ink mt-2 text-sm leading-6 whitespace-pre-wrap">
                          {application.reasonForApplying || "Not provided"}
                        </p>
                      </div>
                      <div>
                        <h3 className="text-navy text-sm font-bold">
                          Career goals
                        </h3>
                        <p className="text-ink mt-2 text-sm leading-6 whitespace-pre-wrap">
                          {application.careerGoals || "Not provided"}
                        </p>
                      </div>
                    </div>
                  </details>
                  {application.additionalInformation && (
                    <div className="border-line mt-4 rounded-lg border p-4">
                      <h3 className="text-navy text-sm font-bold">
                        Additional information
                      </h3>
                      <p className="text-ink mt-2 text-sm leading-6 whitespace-pre-wrap">
                        {application.additionalInformation}
                      </p>
                    </div>
                  )}
                </div>

                <div className="w-full shrink-0 xl:w-60">
                  {application.directRegistration ? (
                    <div className="border-line bg-off-white space-y-2 rounded-lg border p-4">
                      <p className="text-navy text-sm font-bold">
                        Direct registration
                      </p>
                      <p className="text-muted text-sm">
                        Enrolment was created at registration. Use the member
                        directory to manage access and plans.
                      </p>
                      <Link
                        href={`/admin/mentorship/members?${new URLSearchParams({ q: application.email })}`}
                        className="text-navy inline-block text-sm font-semibold underline"
                      >
                        Find member
                      </Link>
                    </div>
                  ) : (
                    <>
                      <form
                        action={updateMentorshipStatus}
                        className="border-line bg-off-white w-full rounded-lg border p-4"
                      >
                        <input type="hidden" name="id" value={application.id} />
                        <label
                          htmlFor={`mentorship-status-${application.id}`}
                          className="text-navy text-sm font-bold"
                        >
                          Application status
                        </label>
                        <select
                          id={`mentorship-status-${application.id}`}
                          name="status"
                          defaultValue={application.status}
                          className="border-line text-ink mt-2 w-full rounded-md border bg-white px-3 py-2.5 text-sm"
                        >
                          {statuses.map((status) => (
                            <option key={status.value} value={status.value}>
                              {status.label}
                            </option>
                          ))}
                        </select>
                        <button
                          type="submit"
                          className="bg-navy hover:bg-deep-navy mt-3 w-full rounded-md px-4 py-2.5 text-sm font-bold text-white"
                        >
                          Save status
                        </button>
                      </form>
                      {application.status === "accepted" &&
                        (application.linkedUserId ? (
                          <p className="text-muted mt-3 text-xs" role="status">
                            Linked to a verified mentee account.
                          </p>
                        ) : (
                          <MentorshipInvitation
                            applicationId={application.id}
                          />
                        ))}
                    </>
                  )}
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
