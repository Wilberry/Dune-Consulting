"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdminUser } from "@/lib/admin/auth";
import { createClient } from "@/lib/supabase/server";
import { emailMentorshipInvitation } from "@/lib/mentorship/invitation-email";
import { generateInvitationCode } from "@/lib/mentorship/invitation-token";

const statusSchema = z.object({
  id: z.uuid(),
  status: z.enum(["new", "reviewing", "accepted", "declined"]),
});

export async function updateMentorshipStatus(formData: FormData) {
  await requireAdminUser();

  const parsed = statusSchema.safeParse({
    id: formData.get("id"),
    status: formData.get("status"),
  });

  if (!parsed.success) {
    throw new Error("Invalid mentorship status update.");
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("mentorship_applications")
    .update({ status: parsed.data.status })
    .eq("id", parsed.data.id);

  if (error) throw new Error(error.message);

  revalidatePath("/admin");
  revalidatePath("/admin/mentorship");
}

export type InvitationActionState =
  | { status: "idle" }
  | { status: "error"; message: string }
  | { status: "created"; code: string; delivery?: "sent" | "unavailable" }
  | { status: "revoked"; message: string };

export async function createMentorshipInvitation(
  _previous: InvitationActionState,
  formData: FormData,
): Promise<InvitationActionState> {
  await requireAdminUser();
  const parsed = z.uuid().safeParse(formData.get("applicationId"));
  if (!parsed.success) {
    return { status: "error", message: "Invalid application." };
  }

  try {
    const { code, tokenHash } = generateInvitationCode();
    const supabase = await createClient();
    const { data: issued, error } = await supabase.rpc(
      "issue_mentorship_invitation",
      {
        p_application_id: parsed.data,
        p_token_hash: tokenHash,
      },
    );

    if (error || issued !== true) {
      return {
        status: "error",
        message:
          "Only approved, unlinked applications with a recorded package can receive invitations.",
      };
    }

    let delivery: "sent" | "unavailable" | undefined;
    if (formData.get("emailInvitation") === "on") {
      const { data: applicant } = await supabase
        .from("mentorship_applications")
        .select("email")
        .eq("id", parsed.data)
        .maybeSingle();
      delivery =
        applicant?.email &&
        (await emailMentorshipInvitation(applicant.email, code, tokenHash))
          ? "sent"
          : "unavailable";
    }
    revalidatePath("/admin/mentorship");
    return { status: "created", code, delivery };
  } catch {
    return {
      status: "error",
      message: "Invitation service is unavailable. Please try again later.",
    };
  }
}

export async function revokeMentorshipInvitation(
  _previous: InvitationActionState,
  formData: FormData,
): Promise<InvitationActionState> {
  await requireAdminUser();
  const id = z.uuid().safeParse(formData.get("applicationId"));
  if (!id.success) return { status: "error", message: "Invalid application." };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("revoke_mentorship_invitation", {
    target_application: id.data,
  });
  if (error)
    return { status: "error", message: "The invitation could not be revoked." };
  revalidatePath("/admin/mentorship");
  return {
    status: "revoked",
    message: data
      ? "The outstanding invitation was revoked."
      : "There is no outstanding invitation.",
  };
}
