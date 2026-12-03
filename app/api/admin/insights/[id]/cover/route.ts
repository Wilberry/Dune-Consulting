import { z } from "zod";
import { getStaffUser } from "@/lib/admin/auth";
import { createClient } from "@/lib/supabase/server";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  if (!(await getStaffUser())) return new Response(null, { status: 404 });
  const { id } = await params;
  if (!z.uuid().safeParse(id).success)
    return new Response(null, { status: 404 });
  const supabase = await createClient();
  const { data: article } = await supabase
    .from("articles")
    .select("cover_image_url")
    .eq("id", id)
    .maybeSingle();
  if (!article?.cover_image_url) return new Response(null, { status: 404 });
  const { data } = await supabase.storage
    .from("insights")
    .download(article.cover_image_url);
  if (!data) return new Response(null, { status: 404 });
  return new Response(data, {
    headers: {
      "Content-Type": data.type,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; sandbox",
    },
  });
}
