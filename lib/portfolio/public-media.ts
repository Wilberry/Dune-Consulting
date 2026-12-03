import { connection } from "next/server";
import { projects } from "@/data/portfolio";
import {
  portfolioMediaSchema,
  portfolioPhotoUrl,
  type PortfolioMedia,
} from "./media";

export async function getPublishedPortfolioMedia() {
  await connection();
  const result = new Map<string, PortfolioMedia>();
  try {
    const { createAdminClient } = await import("@/lib/supabase/admin");
    const { data, error } = await createAdminClient()
      .from("portfolio_media")
      .select("slug,published")
      .not("published", "is", null);
    if (error) return result;

    for (const row of data) {
      const parsed = portfolioMediaSchema.safeParse(row.published);
      if (parsed.success) result.set(row.slug, parsed.data);
    }
  } catch {
    // Public pages retain their approved static media during service outages.
  }
  return result;
}

export async function getPublicPortfolioProjects() {
  const media = await getPublishedPortfolioMedia();
  return projects.map((project) => {
    const selection = media.get(project.slug);
    const cover = selection?.photos.find(({ id }) => id === selection.coverId);
    return {
      ...project,
      image: cover ? portfolioPhotoUrl(project.slug, cover.id) : project.image,
      imageAlt: cover?.alt ?? `${project.title} event artwork`,
      gallery: selection?.photos ?? [],
    };
  });
}
