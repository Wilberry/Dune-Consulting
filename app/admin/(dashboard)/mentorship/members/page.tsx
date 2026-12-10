import Link from "next/link";
import { z } from "zod";
import { requireAdminUser } from "@/lib/admin/auth";
import { createClient } from "@/lib/supabase/server";
import { updateMembership } from "./actions";

const statuses = [
  "pending",
  "active",
  "paused",
  "completed",
  "withdrawn",
] as const;
const pageSize = 20;
const invitationActions: Record<string, string> = {
  ISSUE: "Invitation issued",
  REISSUE: "Invitation reissued",
  REVOKE: "Invitation revoked",
};

export default async function MembersPage({
  searchParams,
}: {
  searchParams: Promise<{
    q?: string;
    status?: string;
    page?: string;
    member?: string;
    saved?: string;
  }>;
}) {
  await requireAdminUser();
  const filters = await searchParams;
  const q = (filters.q ?? "")
    .trim()
    .slice(0, 120)
    .replace(/[^\p{L}\p{N}@.+ -]/gu, "");
  const status = z.enum(statuses).safeParse(filters.status).data ?? "";
  const page =
    z.coerce.number().int().min(1).max(10000).safeParse(filters.page).data ?? 1;
  const id = z.uuid().safeParse(filters.member).data;
  const supabase = await createClient();
  let query = supabase
    .from("mentorship_enrolments")
    .select(
      "id,status,package,cohort_id,application:mentorship_applications!mentorship_enrolments_application_owner_fkey!inner(email,name,status,created_at)",
      { count: "exact" },
    )
    .order("enrolled_at", { ascending: false })
    .order("id")
    .range((page - 1) * pageSize, page * pageSize - 1);
  if (status) query = query.eq("status", status);
  if (q) {
    query = query.or(`email.ilike.%${q}%,name.ilike.%${q}%`, {
      referencedTable: "application",
    });
  }
  const [members, cohorts, selected] = await Promise.all([
    query,
    supabase
      .from("mentorship_cohorts")
      .select("id,name,package,archived_at")
      .order("name"),
    id
      ? supabase
          .from("mentorship_enrolments")
          .select(
            "id,status,package,cohort_id,enrolled_at,application_id,application:mentorship_applications!mentorship_enrolments_application_owner_fkey(email,name,status,created_at)",
          )
          .eq("id", id)
          .maybeSingle()
      : null,
  ]);
  if (members.error || cohorts.error || selected?.error)
    throw new Error("Members could not be loaded.");
  const member = selected?.data;
  const audit = member
    ? await supabase
        .from("mentorship_audit")
        .select("id,entity,changed_at,operation,before_state,after_state")
        .in("entity_id", [member.id, member.application_id])
        .order("changed_at", { ascending: false })
        .limit(50)
    : null;
  if (audit?.error) throw new Error("Member history could not be loaded.");
  const memberApplication =
    member &&
    (Array.isArray(member.application)
      ? member.application[0]
      : member.application);
  const url = (nextPage: number, member?: string) =>
    `?${new URLSearchParams({ q, status, page: String(nextPage), ...(member ? { member } : {}) })}`;

  return (
    <div className="space-y-5">
      <h1 className="text-navy text-3xl font-extrabold">Member directory</h1>
      <form className="flex flex-wrap items-end gap-3">
        <label className="grid gap-1">
          Name or email{" "}
          <input
            name="q"
            defaultValue={q}
            className="border-line rounded border bg-white p-2"
          />
        </label>
        <label className="grid gap-1">
          Membership status{" "}
          <select
            name="status"
            defaultValue={status}
            className="border-line rounded border bg-white p-2"
          >
            <option value="">All statuses</option>
            {statuses.map((value) => (
              <option key={value}>{value}</option>
            ))}
          </select>
        </label>
        <button className="bg-navy rounded px-4 py-2 text-white">Search</button>
      </form>
      <div
        className={
          member
            ? "grid items-start gap-5 xl:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]"
            : "space-y-5"
        }
      >
        <div className="min-w-0 space-y-4">
          <ul className="space-y-2">
            {!members.data.length && <li>No members match your search.</li>}
            {members.data.map((row) => {
              const application = Array.isArray(row.application)
                ? row.application[0]
                : row.application;
              return (
                <li
                  key={row.id}
                  className="border-line rounded border bg-white p-3"
                >
                  <Link
                    href={`${url(page, row.id)}#member-details`}
                    prefetch={false}
                    aria-current={member?.id === row.id ? "true" : undefined}
                    className="text-navy font-semibold underline"
                  >
                    {application?.name ?? application?.email ?? row.id}
                  </Link>
                  {application?.email && (
                    <p className="text-muted mt-1 text-sm break-all">
                      {application.email}
                    </p>
                  )}
                  <span className="text-navy bg-off-white mt-2 inline-flex rounded-full px-2 py-1 text-xs font-semibold capitalize">
                    {row.status}
                  </span>
                </li>
              );
            })}
          </ul>
          <nav aria-label="Member directory pages" className="flex gap-4">
            {page > 1 && (
              <Link href={url(page - 1)} className="underline">
                Previous page
              </Link>
            )}
            {(members.count ?? 0) > page * pageSize && (
              <Link href={url(page + 1)} className="underline">
                Next page
              </Link>
            )}
          </nav>
        </div>
        {member && (
          <section
            id="member-details"
            className="border-line min-w-0 scroll-mt-4 space-y-4 rounded-xl border bg-white p-5"
          >
            <h2 className="text-navy text-xl font-bold">
              {memberApplication?.name || memberApplication?.email}
            </h2>
            <p>{memberApplication?.email}</p>
            <p>
              {member.package} programme. Application{" "}
              {memberApplication?.status}.
            </p>
            <p>
              Enrolled{" "}
              {new Date(member.enrolled_at).toLocaleDateString("en-GB", {
                timeZone: "Africa/Lagos",
              })}
            </p>
            {filters.saved === "1" && (
              <p role="status" className="text-green-800">
                Membership saved.
              </p>
            )}
            <form action={updateMembership} className="space-y-3">
              <input type="hidden" name="id" value={member.id} />
              <input type="hidden" name="filterQuery" value={q} />
              <input type="hidden" name="filterStatus" value={status} />
              <input type="hidden" name="filterPage" value={page} />
              <label className="grid gap-1">
                Status{" "}
                <select
                  name="status"
                  defaultValue={member.status}
                  className="border-line rounded border p-2"
                >
                  {statuses.map((value) => (
                    <option key={value}>{value}</option>
                  ))}
                </select>
              </label>
              <label className="grid gap-1">
                Cohort{" "}
                <select
                  name="cohort"
                  defaultValue={member.cohort_id ?? ""}
                  className="border-line rounded border p-2"
                >
                  <option value="">No cohort</option>
                  {cohorts.data
                    .filter(
                      (row) =>
                        row.id === member.cohort_id ||
                        (!row.archived_at && row.package === member.package),
                    )
                    .map((row) => (
                      <option key={row.id} value={row.id}>
                        {row.name}
                      </option>
                    ))}
                </select>
              </label>
              <details>
                <summary className="cursor-pointer font-semibold">
                  Review and confirm changes
                </summary>
                <p className="my-2">
                  Pausing or withdrawing a membership immediately removes
                  programme access.
                </p>
                <button className="bg-navy rounded px-4 py-2 text-white">
                  Save membership
                </button>
              </details>
            </form>
            <h3 className="text-navy font-bold">
              Application and membership history
            </h3>
            {!audit?.data?.length && <p>No recent membership changes.</p>}
            <ul className="space-y-2">
              {audit?.data?.map((change) => (
                <li key={change.id}>
                  <time dateTime={change.changed_at}>
                    {new Date(change.changed_at).toLocaleString("en-GB", {
                      timeZone: "Africa/Lagos",
                    })}
                  </time>
                  {" · "}
                  {change.entity === "mentorship_claim_invitations"
                    ? (invitationActions[change.operation] ??
                      "Invitation changed")
                    : `${change.entity === "mentorship_applications" ? "Application" : "Membership"} · ${change.before_state?.status ?? "Created"} → ${change.after_state?.status ?? "Removed"}`}
                  {change.entity === "mentorship_enrolments" &&
                    (change.before_state?.cohort_id ?? null) !==
                      (change.after_state?.cohort_id ?? null) &&
                    " · Cohort changed"}
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </div>
  );
}
