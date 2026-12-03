"use server";

import { randomUUID } from "node:crypto";
import { getConnection } from "@/lib/mentorship/meetings/connection";
import { isProgrammeTimeZone } from "@/lib/mentorship/programme";
import { createAdminClient } from "@/lib/supabase/admin";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdminUser } from "@/lib/admin/auth";
import { createClient } from "@/lib/supabase/server";

const optionalId = z
  .union([z.uuid(), z.literal("")])
  .transform((value) => value || null);
const optionalDate = z
  .union([z.iso.date(), z.literal("")])
  .transform((value) => value || null);
const optionalTime = z
  .union([z.iso.datetime({ offset: true }), z.literal("")])
  .transform((value) => value || null);
const title = z.string().trim().min(1).max(200);
const description = z.string().trim().max(20_000);

const schemas = {
  cohorts: z.object({
    name: title.max(160),
    description,
    package: z.enum(["Foundation", "Momentum", "Elevation"]),
    starts_on: optionalDate,
    ends_on: optionalDate,
  }),
  classes: z
    .object({
      title,
      description,
      facilitator: title,
      online: z.enum(["yes", "no"]),
      reminder_minutes: z
        .string()
        .max(80)
        .transform((value) =>
          value.trim() ? [...new Set(value.split(",").map(Number))] : [],
        )
        .refine(
          (values) =>
            values.length <= 10 &&
            values.every((value) =>
              [10080, 2880, 1440, 720, 360, 180, 120, 60, 30, 15, 5].includes(
                value,
              ),
            ),
        ),
      reminder_email: z.enum(["yes", "no"]),
      reminder_in_app: z.enum(["yes", "no"]),
      starts_at: z.iso.datetime({ offset: true }),
      ends_at: z.iso.datetime({ offset: true }),
      timezone: z.string().max(100).refine(isProgrammeTimeZone),
      cohort_id: optionalId,
      status: z.enum([
        "draft",
        "published",
        "rescheduled",
        "cancelled",
        "archived",
      ]),
    })
    .refine((value) => Date.parse(value.ends_at) > Date.parse(value.starts_at)),
  resources: z
    .object({
      title,
      description,
      category: title,
      external_url: z
        .union([z.url({ protocol: /^https$/ }).max(2048), z.literal("")])
        .transform((value) => value || null),
      cohort_id: optionalId,
      enrolment_id: optionalId,
      published_at: optionalTime,
    })
    .refine(
      (value) => Boolean(value.cohort_id) !== Boolean(value.enrolment_id),
    ),
  announcements: z.object({
    title,
    body: description.min(1),
    cohort_id: optionalId,
    published_at: optionalTime,
  }),
} as const;

export type ProgrammeKind = keyof typeof schemas;

const entities = {
  cohorts: "mentorship_cohorts",
  classes: "mentorship_classes",
  resources: "mentorship_resources",
  announcements: "mentorship_announcements",
} as const;

export async function saveProgrammeItem(
  kind: ProgrammeKind,
  formData: FormData,
) {
  await requireAdminUser();
  if (!Object.hasOwn(schemas, kind)) throw new Error("Invalid content type.");
  const id = optionalId.parse(formData.get("id"));
  const result = schemas[kind].safeParse(Object.fromEntries(formData));
  if (!result.success)
    throw new Error("Check the dates, audience and required fields.");
  const supabase = await createClient();
  const table = supabase.from(entities[kind]);
  const values: Record<string, string | boolean | number[] | null> = {
    ...result.data,
  };
  for (const field of ["online", "reminder_email", "reminder_in_app"]) {
    if (field in values) values[field] = values[field] === "yes";
  }
  if (
    kind === "classes" &&
    values.online &&
    (values.status === "published" || values.status === "rescheduled")
  ) {
    if (!(await getConnection()))
      throw new Error(
        "Connect a Microsoft Teams organiser before publishing an online class.",
      );
  }
  let uploaded: string | null = null;
  if (kind === "resources") {
    const file = formData.get("resourceFile");
    if (file instanceof File && file.size > 0) {
      if (
        values.external_url ||
        file.size > 3 * 1024 * 1024 ||
        file.type !== "application/pdf" ||
        (await file.slice(0, 5).text()) !== "%PDF-"
      ) {
        throw new Error("Choose an HTTPS URL or a PDF up to 3 MiB.");
      }
      uploaded = `${randomUUID()}.pdf`;
      const { error } = await createAdminClient()
        .storage.from("mentorship-resources")
        .upload(uploaded, file, { contentType: "application/pdf" });
      if (error) throw new Error("The private PDF could not be uploaded.");
      values.object_path = uploaded;
    } else if (values.external_url) {
      values.object_path = null;
    } else if (!id) {
      throw new Error("Choose an HTTPS URL or a private PDF.");
    }
  }
  const { error, data } = id
    ? await table.update(values).eq("id", id).select("id").single()
    : await table.insert(values).select("id").single();
  if (error) {
    if (uploaded && error.code && /^[0-9A-Z]{5}$/.test(error.code)) {
      await createAdminClient()
        .storage.from("mentorship-resources")
        .remove([uploaded]);
    }
    throw new Error("The programme item could not be saved.");
  }
  revalidatePath("/admin/mentorship/programme");
  revalidatePath("/dashboard", "layout");
  redirect(
    `/admin/mentorship/programme?${new URLSearchParams({ section: kind, edit: data.id, saved: "1" })}`,
  );
}

export async function archiveProgrammeItem(
  kind: ProgrammeKind,
  formData: FormData,
) {
  await requireAdminUser();
  if (!Object.hasOwn(entities, kind)) throw new Error("Invalid content type.");
  const id = z.uuid().parse(formData.get("id"));
  const supabase = await createClient();
  const { error } = await supabase
    .from(entities[kind])
    .update(
      kind === "classes"
        ? { status: "archived" }
        : { archived_at: new Date().toISOString() },
    )
    .eq("id", id);
  if (error) throw new Error("The programme item could not be archived.");
  revalidatePath("/admin/mentorship/programme");
  revalidatePath("/dashboard", "layout");
}

export async function changeClassAssignment(formData: FormData) {
  await requireAdminUser();
  const id = z.uuid().parse(formData.get("id"));
  const enrolmentId = z.uuid().parse(formData.get("enrolment"));
  const operation = z.enum(["add", "remove"]).parse(formData.get("operation"));
  const supabase = await createClient();
  const table = supabase.from("mentorship_class_assignments");
  const result =
    operation === "add"
      ? await table.upsert(
          { class_id: id, enrolment_id: enrolmentId },
          { ignoreDuplicates: true },
        )
      : await table.delete().eq("class_id", id).eq("enrolment_id", enrolmentId);
  if (result.error)
    throw new Error("The class assignment could not be updated.");
  revalidatePath("/admin/mentorship/programme");
  revalidatePath("/dashboard", "layout");
}

export async function saveClassNotes(formData: FormData) {
  await requireAdminUser();
  const id = z.uuid().parse(formData.get("id"));
  const notes = description.parse(formData.get("notes"));
  const supabase = await createClient();
  const { error } = await supabase
    .from("mentorship_class_notes")
    .upsert({ class_id: id, notes });
  if (error) throw new Error("Class notes could not be saved.");
  revalidatePath("/admin/mentorship/programme");
}

export async function retryClassMeeting(formData: FormData) {
  await requireAdminUser();
  const id = z.uuid().parse(formData.get("id"));
  const supabase = await createClient();
  const { error } = await supabase.rpc("retry_mentorship_meeting", {
    target_class: id,
  });
  if (error) throw new Error("The Teams synchronization could not be retried.");
  revalidatePath("/admin/mentorship/programme");
}

export async function updateProgrammeTimeZone(formData: FormData) {
  await requireAdminUser();
  const timezone = z
    .string()
    .max(100)
    .refine(isProgrammeTimeZone)
    .parse(formData.get("timezone"));
  const supabase = await createClient();
  const { error } = await supabase
    .from("mentorship_programme_settings")
    .update({ timezone })
    .eq("id", true);
  if (error) throw new Error("Programme timezone could not be saved.");
  revalidatePath("/admin/mentorship/programme");
  revalidatePath("/dashboard", "layout");
}
