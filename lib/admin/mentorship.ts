import "server-only";

import { createClient } from "@/lib/supabase/server";

export type MentorshipApplicationStatus =
  "new" | "reviewing" | "accepted" | "declined";

export type MentorshipApplication = {
  id: string;
  name: string;
  email: string;
  phone: string;
  professionalRole: string | null;
  selectedPackage: string | null;
  linkedUserId: string | null;
  directRegistration: boolean;
  experienceLevel: string | null;
  education: string | null;
  reasonForApplying: string | null;
  careerGoals: string | null;
  additionalInformation: string | null;
  status: MentorshipApplicationStatus;
  createdAt: string;
  updatedAt: string;
};

export async function getMentorshipApplications(
  status?: MentorshipApplicationStatus,
) {
  const supabase = await createClient();
  const columns =
    "id,name,email,phone,professional_role,selected_package,linked_user_id,experience_level,education,reason_for_applying,career_goals,additional_information,status,created_at,updated_at";
  function query<Columns extends string>(columns: Columns) {
    const request = supabase
      .from("mentorship_applications")
      .select(columns)
      .order("created_at", { ascending: false })
      .limit(100);
    return status ? request.eq("status", status) : request;
  }

  const latest = await query(`${columns},registration_source` as const);
  const { data, error } =
    latest.error?.code === "42703" ? await query(columns) : latest;
  if (error) throw new Error(error.message);

  return (data ?? []).map((application): MentorshipApplication => ({
    id: application.id,
    name: application.name,
    email: application.email,
    phone: application.phone,
    professionalRole: application.professional_role,
    selectedPackage: application.selected_package,
    linkedUserId: application.linked_user_id,
    directRegistration:
      "registration_source" in application &&
      application.registration_source === "direct",
    experienceLevel: application.experience_level,
    education: application.education,
    reasonForApplying: application.reason_for_applying,
    careerGoals: application.career_goals,
    additionalInformation: application.additional_information,
    status: application.status as MentorshipApplicationStatus,
    createdAt: application.created_at,
    updatedAt: application.updated_at,
  }));
}
