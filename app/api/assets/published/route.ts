import { articles as editorialSlots } from "@/data/page-content";
import {
  getPublishedArticles,
  getArticleCoverUrl,
} from "@/lib/insights/articles";
import { portfolioPhotoUrl } from "@/lib/portfolio/media";
import { getPublishedPortfolioMedia } from "@/lib/portfolio/public-media";

export async function GET() {
  const [portfolio, insights] = await Promise.all([
    getPublishedPortfolioMedia(),
    getPublishedArticles().catch(() => []),
  ]);
  const slots: Record<string, { url: string; alt: string }> = {};

  for (const [slug, media] of portfolio) {
    media.photos.slice(0, 3).forEach((photo, index) => {
      slots[`/images/projects/${slug}-${index + 1}.jpg`] = {
        url: portfolioPhotoUrl(slug, photo.id),
        alt: photo.alt,
      };
    });
  }
  for (const article of insights) {
    const slot = editorialSlots.find((slot) => slot.slug === article.slug);
    if (slot && article.coverImagePath) {
      slots[slot.image] = {
        url: getArticleCoverUrl(article),
        alt: `Cover image for ${article.title}`,
      };
    }
  }
  return Response.json(slots, { headers: { "Cache-Control": "no-store" } });
}
