import { NextResponse } from "next/server";
import { z } from "zod";
import { requireActiveMentee } from "@/lib/mentorship/dashboard";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  await requireActiveMentee();
  const id = z.uuid().safeParse((await params).id);
  if (!id.success) return new Response("Resource not found", { status: 404 });
  const client = await createClient();
  const { data: path, error } = await client.rpc("mentorship_resource_object", {
    target_resource: id.data,
  });
  if (error)
    return new Response("Resource is temporarily unavailable", { status: 503 });
  if (typeof path !== "string")
    return new Response("Resource not found", { status: 404 });
  const { data, error: storageError } = await createAdminClient()
    .storage.from("mentorship-resources")
    .createSignedUrl(path, 30, { download: true });
  if (storageError || !data)
    return new Response("Resource is temporarily unavailable", { status: 503 });
  return NextResponse.redirect(data.signedUrl, {
    headers: {
      "Cache-Control": "private, no-store",
      "Referrer-Policy": "no-referrer",
    },
  });
}
