"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdminUser } from "@/lib/admin/auth";
import { createClient } from "@/lib/supabase/server";

export async function updateMembership(formData: FormData) {
  await requireAdminUser();
  const id = z.uuid().parse(formData.get("id"));
  const status = z
    .enum(["pending", "active", "paused", "completed", "withdrawn"])
    .parse(formData.get("status"));
  const cohort = z
    .union([z.uuid(), z.literal("")])
    .parse(formData.get("cohort"));
  const supabase = await createClient();
  const { error } = await supabase.rpc("manage_mentorship_enrolment", {
    target_id: id,
    new_status: status,
    new_cohort_id: cohort || null,
  });
  if (error)
    throw new Error(
      "Check the membership status and cohort package before trying again.",
    );
  revalidatePath("/admin/mentorship/members");
  revalidatePath("/dashboard", "layout");
  const query = new URLSearchParams({
    member: id,
    q: String(formData.get("filterQuery") ?? "").slice(0, 120),
    status: String(formData.get("filterStatus") ?? "").slice(0, 20),
    page: String(formData.get("filterPage") ?? "").slice(0, 6),
    saved: "1",
  });
  redirect(`/admin/mentorship/members?${query}`);
}
