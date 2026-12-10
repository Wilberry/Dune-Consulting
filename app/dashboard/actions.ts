"use server";

import { z } from "zod";
import { mentorshipPlan } from "@/lib/mentorship/plans";
import { requireActiveMentee } from "@/lib/mentorship/dashboard";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { hashInvitationCode } from "@/lib/mentorship/invitation-token";

export type ClaimState = {
  status: "idle" | "error" | "success";
  message?: string;
};

export async function logoutMentee() {
  const supabase = await createClient();
  const { error } = await supabase.auth.signOut();

  if (error) {
    throw new Error("The sign-out request could not be completed.");
  }

  redirect("/dashboard/login");
}

export async function claimMentorshipApplication(
  _previous: ClaimState,
  formData: FormData,
): Promise<ClaimState> {
  const tokenHash = hashInvitationCode(formData.get("invitationCode"));
  if (!tokenHash) {
    return {
      status: "error",
      message: "Enter the private invitation code provided by staff.",
    };
  }

  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError || !user) {
      return { status: "error", message: "Sign in to link your enrolment." };
    }

    const { data: result, error } = await supabase.rpc(
      "claim_mentorship_with_code",
      { p_token_hash: tokenHash },
    );

    if (error || (result !== "claimed" && result !== "already_claimed")) {
      return {
        status: "error",
        message:
          "The invitation could not be used. Confirm your account email is verified and ask staff for a valid code.",
      };
    }

    revalidatePath("/dashboard", "layout");
  } catch {
    return {
      status: "error",
      message:
        "The invitation service is temporarily unavailable. Please try again.",
    };
  }
  redirect("/dashboard?membership=activated");
}

export async function updateMenteeDisplayName(
  _previous: ClaimState,
  formData: FormData,
): Promise<ClaimState> {
  const name = formData.get("displayName");
  if (
    typeof name !== "string" ||
    name.trim().length < 2 ||
    name.trim().length > 120
  ) {
    return {
      status: "error",
      message: "Enter a name between 2 and 120 characters.",
    };
  }

  try {
    const supabase = await createClient();
    const { data: auth, error: authError } = await supabase.auth.getUser();
    if (authError || !auth.user) {
      return { status: "error", message: "Please sign in again." };
    }

    const { error } = await supabase.rpc("update_mentee_display_name", {
      new_name: name.trim(),
    });
    if (error) {
      return { status: "error", message: "Your profile could not be updated." };
    }

    revalidatePath("/dashboard", "layout");
    return { status: "success", message: "Display name updated." };
  } catch {
    return {
      status: "error",
      message: "Profile editing is temporarily unavailable.",
    };
  }
}

export async function markMenteeNotificationsRead(formData: FormData) {
  const { enrolment } = await requireActiveMentee();
  const id = formData.get("id");
  const supabase = await createClient();
  let update = supabase
    .from("mentorship_notifications")
    .update({ read_at: new Date().toISOString() })
    .eq("enrolment_id", enrolment.id)
    .is("read_at", null);
  if (id !== "all") update = update.eq("id", z.uuid().parse(id));
  const { error } = await update;
  if (error) throw new Error("Notifications could not be updated.");
  revalidatePath("/dashboard", "layout");
}

export async function upgradeMyMentorshipPlan(
  _previous: ClaimState,
  formData: FormData,
): Promise<ClaimState> {
  const plan = mentorshipPlan.safeParse(formData.get("plan"));
  if (!plan.success)
    return { status: "error", message: "Choose a valid plan." };

  const { enrolment } = await requireActiveMentee();
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("upgrade_mentorship_plan", {
    target_enrolment: enrolment.id,
    target_plan: plan.data,
  });
  if (error || (data !== "upgraded" && data !== "unchanged")) {
    return {
      status: "error",
      message:
        "This upgrade is unavailable. Check your current plan and try again.",
    };
  }
  revalidatePath("/dashboard", "layout");
  return {
    status: "success",
    message: `Your ${plan.data} plan is active. No payment was collected.`,
  };
}
