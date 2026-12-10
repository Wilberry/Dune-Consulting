"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { mentorshipPlan } from "@/lib/mentorship/plans";
import type { ClaimState } from "@/app/dashboard/actions";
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

export async function upgradeMemberPlan(
  memberId: string,
  _previous: ClaimState,
  formData: FormData,
): Promise<ClaimState> {
  await requireAdminUser();
  const plan = mentorshipPlan.safeParse(formData.get("plan"));
  if (!plan.success)
    return { status: "error", message: "Choose a valid plan." };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("upgrade_mentorship_plan", {
    target_enrolment: z.uuid().parse(memberId),
    target_plan: plan.data,
  });
  if (error || (data !== "upgraded" && data !== "unchanged")) {
    return {
      status: "error",
      message:
        "This member cannot move to that plan. Check their membership status.",
    };
  }
  revalidatePath("/admin/mentorship/members");
  revalidatePath("/dashboard", "layout");
  return {
    status: "success",
    message: `Member upgraded to ${plan.data}. No payment was collected.`,
  };
}

export async function changeMemberCertificate(
  memberId: string,
  _previous: ClaimState,
  formData: FormData,
): Promise<ClaimState> {
  await requireAdminUser();
  const operation = z
    .enum(["issue", "revoke"])
    .safeParse(formData.get("operation"));
  if (!operation.success)
    return { status: "error", message: "Choose a certificate action." };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc(
    operation.data === "issue"
      ? "issue_mentorship_certificate"
      : "revoke_mentorship_certificate",
    { target_enrolment: z.uuid().parse(memberId) },
  );
  if (error || !data) {
    return {
      status: "error",
      message:
        "The certificate could not be updated. Check that the membership is completed and the recipient name is valid.",
    };
  }
  revalidatePath("/admin/mentorship/members");
  revalidatePath("/dashboard/certificates");
  return {
    status: "success",
    message:
      operation.data === "issue"
        ? "Certificate issued. The mentee can download it from their dashboard."
        : "Certificate revoked. The verification link now shows it as invalid.",
  };
}
