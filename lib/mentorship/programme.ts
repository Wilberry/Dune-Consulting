import "server-only";

import { createClient } from "@/lib/supabase/server";

export async function getProgrammeContent(
  enrolmentId: string,
  cohortId: string | null,
) {
  const supabase = await createClient();
  const assignments = await supabase
    .from("mentorship_class_assignments")
    .select("class_id")
    .eq("enrolment_id", enrolmentId);
  if (assignments.error)
    throw new Error("Class assignments could not be loaded.");
  const classAudience = [
    ...(cohortId ? [`cohort_id.eq.${cohortId}`] : []),
    ...assignments.data.map(({ class_id }) => `id.eq.${class_id}`),
  ];
  const [classes, resources, announcements] = await Promise.all([
    supabase
      .from("mentorship_classes")
      .select(
        "id,title,description,facilitator,starts_at,ends_at,timezone,status,online",
      )
      .in("status", ["published", "rescheduled", "cancelled"])
      .or(classAudience.join(",") || "id.is.null")
      .order("starts_at"),
    supabase
      .from("mentorship_resources")
      .select("id,title,description,category,external_url")
      .lte("published_at", new Date().toISOString())
      .is("archived_at", null)
      .or(
        cohortId
          ? `enrolment_id.eq.${enrolmentId},cohort_id.eq.${cohortId}`
          : `enrolment_id.eq.${enrolmentId}`,
      )
      .order("title"),
    supabase
      .from("mentorship_announcements")
      .select("id,title,body,published_at")
      .lte("published_at", new Date().toISOString())
      .is("archived_at", null)
      .or(
        cohortId
          ? `cohort_id.is.null,cohort_id.eq.${cohortId}`
          : "cohort_id.is.null",
      )
      .order("published_at", { ascending: false }),
  ]);

  if (classes.error || resources.error || announcements.error) {
    throw new Error("Programme content could not be loaded.");
  }

  return {
    classes: classes.data,
    resources: resources.data,
    announcements: announcements.data,
  };
}

export function formatClassTime(value: string, timezone: string) {
  return new Intl.DateTimeFormat("en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: timezone,
  }).format(new Date(value));
}

export function isProgrammeTimeZone(value: string) {
  if (!/^[A-Za-z][A-Za-z0-9_+/-]*$/.test(value)) return false;
  try {
    return !!new Intl.DateTimeFormat("en", {
      timeZone: value,
    }).resolvedOptions().timeZone;
  } catch {
    return false;
  }
}

export async function getProgrammeTimeZone() {
  const client = await createClient();
  const { data, error } = await client
    .from("mentorship_programme_settings")
    .select("timezone")
    .eq("id", true)
    .maybeSingle();
  if (error) throw new Error("Programme settings could not be loaded.");
  return data && isProgrammeTimeZone(data.timezone)
    ? data.timezone
    : "Africa/Lagos";
}
