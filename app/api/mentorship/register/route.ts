import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { checkPublicFormAbuse } from "@/lib/forms/abuse-guard";
import { mentorshipPlan } from "@/lib/mentorship/plans";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

const registration = z.object({
  name: z.string().trim().min(2).max(120),
  email: z
    .email()
    .max(254)
    .transform((email) => email.toLowerCase()),
  phone: z
    .string()
    .trim()
    .regex(/^\+?[\d(). -]{7,32}$/)
    .refine((value) => value.replace(/\D/g, "").length >= 7),
  password: z
    .string()
    .min(8)
    .max(72)
    .refine((value) => Buffer.byteLength(value, "utf8") <= 72),
  plan: mentorshipPlan,
  website: z.literal(""),
});

function errorResponse(message: string, status: number) {
  return NextResponse.json({ message }, { status });
}

export async function POST(request: NextRequest) {
  const origin = URL.parse(request.headers.get("origin") ?? "");
  if (
    !origin ||
    origin.host !== request.headers.get("host") ||
    (process.env.VERCEL_ENV && origin.protocol !== "https:")
  ) {
    return errorResponse("Open the registration page and try again.", 403);
  }
  const abuse = await checkPublicFormAbuse(request, "mentorship", {
    protectPreview: true,
  });
  if (!abuse.ok) return abuse.response;

  const submitted = registration.safeParse(
    await request.json().catch(() => null),
  );
  if (!submitted.success) {
    return errorResponse(
      "Check your name, email, phone, plan and password. Use at least eight password characters.",
      400,
    );
  }

  const { name, email, phone, password, plan } = submitted.data;
  try {
    const admin = createAdminClient();
    // The schema and Auth trigger arrive in the same migration. Never create
    // a password account against a database that cannot enrol it atomically.
    const readiness = await admin
      .from("mentorship_applications")
      .select("registration_source")
      .limit(0);
    if (readiness.error)
      return errorResponse(
        "Registration is temporarily unavailable. Please try again.",
        503,
      );
    const { data, error } = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { full_name: name, phone },
      app_metadata: { dune_mentorship_registration: plan },
    });

    if (error) {
      if (
        error.code === "email_exists" ||
        error.code === "user_already_exists"
      ) {
        return errorResponse(
          "If you already have an account, sign in or use password recovery. You can contact us if you need help with your enrolment.",
          409,
        );
      }
      return errorResponse(
        "Registration is temporarily unavailable. Please try again.",
        503,
      );
    }

    const enrolment = await admin
      .from("mentorship_enrolments")
      .select("id")
      .eq("user_id", data.user.id)
      .eq("status", "active")
      .maybeSingle();
    if (enrolment.error || !enrolment.data) {
      return errorResponse(
        "Registration could not be completed. Contact us if you need help.",
        503,
      );
    }

    const supabase = await createClient();
    const { error: signInError } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    if (signInError)
      return NextResponse.json({ status: "registered" }, { status: 201 });
    return NextResponse.json({ status: "signed-in" }, { status: 201 });
  } catch {
    return errorResponse(
      "Registration is temporarily unavailable. Please try again.",
      503,
    );
  }
}
