import type { NextRequest } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { isAllowedProductionFormOrigin } from "@/lib/forms/abuse-policy";
import { renderMentorshipCertificate } from "@/lib/mentorship/certificate-pdf";

export const runtime = "nodejs";

export async function GET(
  request: NextRequest,
  context: RouteContext<"/dashboard/certificates/[id]/download">,
) {
  const id = z.uuid().safeParse((await context.params).id);
  if (!id.success) return new Response(null, { status: 404 });

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return new Response(null, { status: 401 });
  const { data, error } = await supabase
    .from("mentorship_certificates")
    .select(
      "id,recipient_name,package,issued_at,enrolment:mentorship_enrolments!inner(user_id,status)",
    )
    .eq("id", id.data)
    .eq("enrolment.user_id", user.id)
    .eq("enrolment.status", "completed")
    .is("revoked_at", null)
    .maybeSingle();

  if (error) return new Response(null, { status: 503 });
  if (!data) return new Response(null, { status: 404 });
  const origin =
    process.env.VERCEL_ENV === "preview" && process.env.VERCEL_URL
      ? `https://${process.env.VERCEL_URL}`
      : process.env.NEXT_PUBLIC_SITE_URL;
  if (process.env.VERCEL_ENV && !isAllowedProductionFormOrigin(origin, null)) {
    return new Response("Certificate verification origin is unavailable.", {
      status: 503,
    });
  }
  const url = new URL(
    `/certificates/verify/${data.id}`,
    origin || request.nextUrl.origin,
  );
  const pdf = await renderMentorshipCertificate(data, url.href);
  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="dune-mentorship-${data.id}.pdf"`,
      "Cache-Control": "private, no-store",
    },
  });
}
