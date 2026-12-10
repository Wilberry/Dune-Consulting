import { calendarClassTime } from "@/lib/mentorship/class-time";
import { getProgrammeTimeZone } from "@/lib/mentorship/programme";
import { ProgrammeCalendar } from "@/components/mentee/programme-calendar";
import Link from "next/link";
import { requireAdminUser } from "@/lib/admin/auth";
import { createClient } from "@/lib/supabase/server";
import {
  archiveProgrammeItem,
  changeClassAssignment,
  saveProgrammeItem,
  saveClassNotes,
  retryClassMeeting,
  updateProgrammeTimeZone,
  type ProgrammeKind,
} from "./actions";

const fieldGroups = {
  cohorts: [
    { label: "Cohort details", fields: ["name", "description", "package"] },
    { label: "Dates", fields: ["starts_on", "ends_on"] },
  ],
  classes: [
    { label: "Class details", fields: ["title", "description", "facilitator"] },
    {
      label: "Schedule and meeting",
      fields: ["starts_at", "ends_at", "timezone", "online"],
    },
    { label: "Audience and publication", fields: ["status", "cohort_id"] },
    {
      label: "Reminders",
      fields: ["reminder_minutes", "reminder_email", "reminder_in_app"],
    },
  ],
  resources: [
    { label: "Resource details", fields: ["title", "description", "category"] },
    {
      label: "Access and publication",
      fields: ["cohort_id", "enrolment_id", "published_at"],
    },
    { label: "File or link", fields: ["external_url"] },
  ],
  announcements: [
    { label: "Announcement", fields: ["title", "body"] },
    {
      label: "Audience and publication",
      fields: ["cohort_id", "published_at"],
    },
  ],
} as const;

const tables = {
  cohorts: "mentorship_cohorts",
  classes: "mentorship_classes",
  resources: "mentorship_resources",
  announcements: "mentorship_announcements",
} as const;

const sectionLabels = {
  cohorts: "Cohorts",
  classes: "Classes",
  calendar: "Calendar",
  resources: "Resources",
  announcements: "Announcements",
} as const;

function ProgrammeSections({
  current,
}: {
  current: keyof typeof sectionLabels;
}) {
  return (
    <nav
      aria-label="Programme administration"
      className="border-line flex flex-wrap gap-1.5 rounded-xl border bg-white p-2"
    >
      {Object.entries(sectionLabels).map(([value, label]) => (
        <Link
          key={value}
          href={`?section=${value}`}
          aria-current={value === current ? "page" : undefined}
          className="text-navy hover:bg-off-white aria-[current=page]:bg-amber/20 inline-flex min-h-10 items-center rounded-lg px-3 text-sm font-semibold"
        >
          {label}
        </Link>
      ))}
    </nav>
  );
}

export default async function ProgrammeAdminPage({
  searchParams,
}: {
  searchParams: Promise<{
    section?: string;
    edit?: string;
    view?: string;
    date?: string;
    cohort?: string;
    status?: string;
    saved?: string;
  }>;
}) {
  await requireAdminUser();
  const { section, edit, view, date, cohort, status, saved } =
    await searchParams;
  const kind: ProgrammeKind =
    section === "classes" ||
    section === "resources" ||
    section === "announcements"
      ? section
      : "cohorts";
  const supabase = await createClient();
  const timezone = await getProgrammeTimeZone();
  if (section === "calendar") {
    let query = supabase
      .from("mentorship_classes")
      .select("id,title,starts_at,status")
      .order("starts_at");
    if (cohort && /^[a-f0-9-]{36}$/i.test(cohort))
      query = query.eq("cohort_id", cohort);
    if (status) query = query.eq("status", status);
    const [events, cohortOptions] = await Promise.all([
      query,
      supabase.from("mentorship_cohorts").select("id,name").order("name"),
    ]);
    if (events.error || cohortOptions.error)
      throw new Error("The class calendar could not be loaded.");
    return (
      <div className="space-y-5">
        <h1 className="text-navy text-3xl font-extrabold">Class calendar</h1>
        <ProgrammeSections current="calendar" />
        <form className="flex flex-wrap items-end gap-3">
          <input type="hidden" name="section" value="calendar" />
          <input type="hidden" name="view" value={view ?? ""} />
          <input type="hidden" name="date" value={date ?? ""} />
          <label className="grid gap-1">
            Cohort{" "}
            <select
              name="cohort"
              defaultValue={cohort ?? ""}
              className="border-line rounded border bg-white p-2"
            >
              <option value="">All cohorts</option>
              {cohortOptions.data.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </label>
          <label className="grid gap-1">
            Status{" "}
            <select
              name="status"
              defaultValue={status ?? ""}
              className="border-line rounded border bg-white p-2"
            >
              <option value="">All statuses</option>
              {[
                "draft",
                "published",
                "rescheduled",
                "cancelled",
                "archived",
              ].map((item) => (
                <option key={item}>{item}</option>
              ))}
            </select>
          </label>
          <button className="bg-navy rounded px-4 py-2 text-white">
            Apply filters
          </button>
        </form>
        <details>
          <summary className="text-navy cursor-pointer font-semibold">
            Programme timezone
          </summary>
          <form
            action={updateProgrammeTimeZone}
            className="mt-2 flex flex-wrap items-end gap-3"
          >
            <label className="grid gap-1">
              IANA timezone
              <input
                name="timezone"
                defaultValue={timezone}
                required
                className="border-line rounded border bg-white p-2"
              />
            </label>
            <button className="bg-navy rounded px-4 py-2 text-white">
              Save timezone
            </button>
          </form>
        </details>
        <ProgrammeCalendar
          timezone={timezone}
          classes={events.data}
          view={view}
          date={date}
          admin
          filters={{
            section: "calendar",
            cohort: cohort ?? "",
            status: status ?? "",
          }}
        />
      </div>
    );
  }
  const [items, cohorts] = await Promise.all([
    supabase
      .from(tables[kind])
      .select("*")
      .order(kind === "cohorts" ? "name" : "title"),
    supabase
      .from(tables.cohorts)
      .select("id,name")
      .is("archived_at", null)
      .order("name"),
  ]);
  if (items.error || cohorts.error)
    throw new Error("Programme administration could not be loaded.");
  const classDate =
    typeof date === "string" && /^20\d{2}-\d{2}-\d{2}$/.test(date)
      ? date
      : null;
  const item = items.data.find((row) => row.id === edit);
  const [memberOptions, assignments] = await Promise.all([
    kind === "resources" || (kind === "classes" && item)
      ? supabase
          .from("mentorship_enrolments")
          .select(
            "id,application:mentorship_applications!mentorship_enrolments_application_owner_fkey(email)",
          )
          .order("id")
      : null,
    kind === "classes" && item
      ? supabase
          .from("mentorship_class_assignments")
          .select("enrolment_id")
          .eq("class_id", item.id)
      : null,
  ]);
  if (memberOptions?.error || assignments?.error)
    throw new Error("Member assignments could not be loaded.");
  const assigned = new Set(assignments?.data.map((row) => row.enrolment_id));
  const members =
    memberOptions?.data.map((row) => ({
      id: row.id,
      label:
        (Array.isArray(row.application) ? row.application[0] : row.application)
          ?.email ?? row.id,
    })) ?? [];
  const synchronization =
    kind === "classes" && item
      ? await supabase
          .from("mentorship_meetings")
          .select("state,error_code")
          .eq("class_id", item.id)
          .maybeSingle()
      : null;
  if (synchronization?.error)
    throw new Error("Meeting status could not be loaded.");
  const notes =
    kind === "classes" && item
      ? await supabase
          .from("mentorship_class_notes")
          .select("notes")
          .eq("class_id", item.id)
          .maybeSingle()
      : null;
  if (notes?.error) throw new Error("Class notes could not be loaded.");
  const delivery =
    kind === "classes" && item
      ? await supabase
          .from("mentorship_delivery_jobs")
          .select("id,state,last_error,due_at")
          .eq("entity_id", item.id)
          .in("kind", ["reminder", "email"])
          .order("due_at", { ascending: false })
          .limit(25)
      : null;
  if (delivery?.error)
    throw new Error("Class reminder status could not be loaded.");
  const itemLabel = kind === "classes" ? "class" : kind.slice(0, -1);
  const input =
    "border-line w-full rounded-lg border bg-white px-3 py-2 font-normal";
  const button = "bg-navy rounded-lg px-4 py-2 text-sm font-bold text-white";

  return (
    <div className="space-y-6">
      <h1 className="text-navy text-3xl font-extrabold">
        {sectionLabels[kind]}
      </h1>
      <ProgrammeSections current={kind} />
      {saved === "1" && (
        <p
          role="status"
          className="rounded border border-green-200 bg-green-50 p-3 text-green-800"
        >
          Programme item saved.
        </p>
      )}
      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,0.75fr)_minmax(0,1.25fr)]">
        <section aria-labelledby="programme-records">
          <div className="mb-3 flex items-center justify-between gap-3">
            <h2 id="programme-records" className="text-navy font-bold">
              Existing {kind}
            </h2>
            <Link
              href={`?section=${kind}#programme-editor`}
              className="text-navy border-line hover:border-amber rounded-lg border bg-white px-3 py-2 text-sm font-semibold"
            >
              New {itemLabel}
            </Link>
          </div>
          <ul className="space-y-2">
            {items.data.length === 0 && <li>No {kind} yet.</li>}
            {items.data.map((row) => (
              <li
                key={row.id}
                className="border-line rounded-lg border bg-white p-4"
              >
                <Link
                  href={`?section=${kind}&edit=${row.id}#programme-editor`}
                  prefetch={false}
                  aria-current={item?.id === row.id ? "true" : undefined}
                  className="text-navy font-semibold underline"
                >
                  {row.title ?? row.name}
                </Link>
                {(row.archived_at || row.status === "archived") && (
                  <span className="ml-2 text-sm">Archived</span>
                )}
              </li>
            ))}
          </ul>
        </section>
        <div
          id="programme-editor"
          className="border-line min-w-0 scroll-mt-24 space-y-4 rounded-xl border bg-white p-5"
        >
          <h2 className="text-navy text-xl font-bold">
            {item ? "Edit" : "Create"} {itemLabel}
          </h2>
          {synchronization?.data && (
            <p role="status">
              Teams synchronization {synchronization.data.state}
              {synchronization.data.error_code
                ? ` · ${synchronization.data.error_code}`
                : ""}
            </p>
          )}
          {synchronization?.data?.state === "failed" && (
            <form action={retryClassMeeting}>
              <input type="hidden" name="id" value={item?.id} />
              <button className={button}>Retry Teams synchronization</button>
            </form>
          )}
          <form
            key={item?.id ?? kind}
            action={saveProgrammeItem.bind(null, kind)}
            className="space-y-4"
          >
            <input type="hidden" name="id" value={item?.id ?? ""} />
            {fieldGroups[kind].map((group) => (
              <fieldset
                key={group.label}
                className="border-line grid min-w-0 gap-4 rounded-xl border bg-white px-4 pt-2 pb-4"
              >
                <legend className="text-navy px-1 text-sm font-bold">
                  {group.label}
                </legend>
                {group.fields.map((field) => {
                  const value =
                    item?.[field] ??
                    (field === "timezone"
                      ? timezone
                      : field === "reminder_minutes"
                        ? "1440, 60, 15"
                        : field === "reminder_email" ||
                            field === "reminder_in_app"
                          ? true
                          : classDate && field === "starts_at"
                            ? calendarClassTime(classDate, "09", timezone)
                            : classDate && field === "ends_at"
                              ? calendarClassTime(classDate, "10", timezone)
                              : "");
                  const options =
                    field === "package"
                      ? ["Foundation", "Momentum", "Elevation"]
                      : field === "status"
                        ? [
                            "draft",
                            "published",
                            "rescheduled",
                            "cancelled",
                            "archived",
                          ]
                        : null;
                  return (
                    <label
                      key={field}
                      className="text-navy block text-sm font-semibold"
                    >
                      <span className="mb-1 block capitalize">
                        {field
                          .replaceAll("_", " ")
                          .replace("cohort id", "cohort")}
                      </span>
                      {field === "cohort_id" ? (
                        <select
                          name={field}
                          defaultValue={value}
                          className={input}
                        >
                          <option value="">No cohort</option>
                          {cohorts.data.map((cohort) => (
                            <option key={cohort.id} value={cohort.id}>
                              {cohort.name}
                            </option>
                          ))}
                          {value &&
                            !cohorts.data.some(
                              (cohort) => cohort.id === value,
                            ) && <option value={value}>Archived cohort</option>}
                        </select>
                      ) : field === "online" ||
                        field === "reminder_email" ||
                        field === "reminder_in_app" ? (
                        <select
                          name={field}
                          defaultValue={value === true ? "yes" : "no"}
                          className={input}
                        >
                          <option value="no">No</option>
                          <option value="yes">
                            {field === "online"
                              ? "Yes, create a Teams meeting"
                              : "Yes"}
                          </option>
                        </select>
                      ) : field === "enrolment_id" ? (
                        <select
                          name={field}
                          defaultValue={value}
                          className={input}
                        >
                          <option value="">No individual member</option>
                          {members.map((member) => (
                            <option key={member.id} value={member.id}>
                              {member.label}
                            </option>
                          ))}
                        </select>
                      ) : options ? (
                        <select
                          name={field}
                          defaultValue={value || options[0]}
                          className={input}
                        >
                          {options.map((option) => (
                            <option key={option}>{option}</option>
                          ))}
                        </select>
                      ) : field === "description" || field === "body" ? (
                        <textarea
                          name={field}
                          defaultValue={value}
                          rows={4}
                          className={input}
                        />
                      ) : (
                        <input
                          name={field}
                          defaultValue={value}
                          className={input}
                          type={
                            field.endsWith("_on")
                              ? "date"
                              : field === "external_url"
                                ? "url"
                                : "text"
                          }
                          placeholder={
                            field.endsWith("_at")
                              ? "2026-12-10T09:00:00+01:00"
                              : undefined
                          }
                        />
                      )}
                      {field === "reminder_minutes" && (
                        <span className="text-muted mt-1 block font-normal">
                          Enter comma-separated minutes: 10080, 2880, 1440, 720,
                          360, 180, 120, 60, 30, 15 or 5. Leave blank to
                          disable.
                        </span>
                      )}
                      {field.endsWith("_at") && (
                        <span className="text-muted mt-1 block font-normal">
                          Enter a date and time with a UTC offset, including
                          seconds.
                        </span>
                      )}
                    </label>
                  );
                })}
              </fieldset>
            ))}
            {kind === "resources" && (
              <label className="text-navy block text-sm font-semibold">
                Private PDF
                <input
                  type="file"
                  accept="application/pdf"
                  name="resourceFile"
                  className={input}
                />
                <span className="text-muted block font-normal">
                  Up to 3 MiB. Clear the external URL before uploading.{" "}
                  {item?.object_path
                    ? "A private PDF is already attached."
                    : ""}
                </span>
              </label>
            )}
            <button className={button}>Save item</button>
          </form>
          {kind === "classes" && item && (
            <form action={saveClassNotes} className="space-y-2">
              <input type="hidden" name="id" value={item.id} />
              <label className="text-navy block font-bold">
                Administrative notes
                <textarea
                  name="notes"
                  defaultValue={notes?.data?.notes ?? ""}
                  className={input}
                  rows={4}
                />
              </label>
              <button className={button}>Save notes</button>
            </form>
          )}
          {kind === "classes" && item && (
            <section className="space-y-3">
              <h3 className="text-navy font-bold">
                Individual class assignments
              </h3>
              {members
                .filter((member) => assigned.has(member.id))
                .map((member) => (
                  <form
                    key={member.id}
                    action={changeClassAssignment}
                    className="flex flex-wrap items-center justify-between gap-3"
                  >
                    <input type="hidden" name="id" value={item.id} />
                    <input type="hidden" name="enrolment" value={member.id} />
                    <span>{member.label}</span>
                    <button
                      name="operation"
                      value="remove"
                      className="text-navy font-semibold underline"
                    >
                      Remove assignment
                    </button>
                  </form>
                ))}
              {members.some((member) => !assigned.has(member.id)) && (
                <form action={changeClassAssignment} className="space-y-2">
                  <input type="hidden" name="id" value={item.id} />
                  <label className="grid gap-1">
                    Add member
                    <select name="enrolment" className={input} required>
                      <option value="">Select a member</option>
                      {members
                        .filter((member) => !assigned.has(member.id))
                        .map((member) => (
                          <option key={member.id} value={member.id}>
                            {member.label}
                          </option>
                        ))}
                    </select>
                  </label>
                  <button name="operation" value="add" className={button}>
                    Assign member
                  </button>
                </form>
              )}
            </section>
          )}
          {delivery?.data && (
            <details>
              <summary className="text-navy cursor-pointer text-sm font-semibold">
                Recent reminder jobs
              </summary>
              {!delivery.data.length && (
                <p className="text-muted mt-2 text-sm">No reminder jobs yet.</p>
              )}
              <ul className="mt-2 space-y-1">
                {delivery.data.map((job) => (
                  <li key={job.id} className="text-sm">
                    <time dateTime={job.due_at}>
                      {new Date(job.due_at).toLocaleString("en-GB", {
                        timeZone: timezone,
                      })}
                    </time>
                    {" · "}
                    <span className="capitalize">{job.state}</span>
                    {job.last_error && ` · ${job.last_error}`}
                  </li>
                ))}
              </ul>
            </details>
          )}
          {item && !item.archived_at && item.status !== "archived" && (
            <details>
              <summary className="text-navy cursor-pointer text-sm font-semibold">
                Archive item
              </summary>
              <form
                action={archiveProgrammeItem.bind(null, kind)}
                className="mt-2"
              >
                <input type="hidden" name="id" value={item.id} />
                <button className={button}>Confirm archive</button>
              </form>
            </details>
          )}
        </div>
      </div>
    </div>
  );
}
