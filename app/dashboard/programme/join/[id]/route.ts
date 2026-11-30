import { NextResponse } from "next/server";
import { z } from "zod";
import { requireActiveMentee } from "@/lib/mentorship/dashboard";
import { isTeamsUrl } from "@/lib/mentorship/meetings/graph";
import { createClient } from "@/lib/supabase/server";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  await requireActiveMentee();
  const id = z.uuid().safeParse((await params).id);
  if (!id.success) return new Response("Class not found", { status: 404 });
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("mentorship_join_url", {
    target_class: id.data,
  });
  if (error)
    return new Response("Meeting is temporarily unavailable", { status: 503 });
  if (typeof data !== "string" || !isTeamsUrl(data)) {
    return new NextResponse(null, {
      status: 303,
      headers: {
        Location: "/dashboard/programme/classes?meeting=unavailable",
        "Cache-Control": "private, no-store",
      },
    });
  }
  return NextResponse.redirect(data, {
    headers: {
      "Cache-Control": "private, no-store",
      "Referrer-Policy": "no-referrer",
    },
  });
}
