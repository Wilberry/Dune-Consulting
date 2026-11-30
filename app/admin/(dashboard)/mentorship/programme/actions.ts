"use server";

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
      starts_at: z.iso.datetime({ offset: true }),
      ends_at: z.iso.datetime({ offset: true }),
      timezone: z
        .string()
        .max(100)
        .refine((value) => {
          try {
            return (
              /^[A-Za-z][A-Za-z0-9_+/-]*$/.test(value) &&
              !!new Intl.DateTimeFormat("en", {
                timeZone: value,
              }).resolvedOptions().timeZone
            );
          } catch {
            return false;
          }
        }),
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
      external_url: z.url({ protocol: /^https$/ }).max(2048),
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
  const values: Record<string, string | null> = result.data;
  const { error } = id
    ? await table.update(values).eq("id", id)
    : await table.insert(values);
  if (error) throw new Error("The programme item could not be saved.");
  revalidatePath("/admin/mentorship/programme");
  revalidatePath("/dashboard", "layout");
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
