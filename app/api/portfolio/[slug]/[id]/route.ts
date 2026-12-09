import { z } from "zod";
import { getStaffUser } from "@/lib/admin/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  isPortfolioSlug,
  portfolioBucket,
  portfolioMediaSchema,
  portfolioObjectPath,
} from "@/lib/portfolio/media";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ slug: string; id: string }> },
) {
  const { slug, id } = await params;
  const headers = {
    "Cache-Control": "private, no-store",
    "X-Content-Type-Options": "nosniff",
  };
  if (!isPortfolioSlug(slug) || !z.uuid().safeParse(id).success) {
    return new Response(null, { status: 404, headers });
  }
  const draft = new URL(request.url).searchParams.get("draft") === "1";
  if (draft && (await getStaffUser())?.role !== "admin")
    return new Response(null, { status: 404, headers });
  const db = createAdminClient();
  const { data: row } = await db
    .from("portfolio_media")
    .select("draft,published")
    .eq("slug", slug)
    .maybeSingle();
  const media = portfolioMediaSchema.safeParse(
    draft ? row?.draft : row?.published,
  );
  if (!media.success || !media.data.photos.some((photo) => photo.id === id))
    return new Response(null, { status: 404, headers });
  const { data } = await db.storage
    .from(portfolioBucket)
    .download(portfolioObjectPath(slug, id));
  if (!data) return new Response(null, { status: 404, headers });
  return new Response(data, {
    headers: { ...headers, "Content-Type": "image/webp" },
  });
}
