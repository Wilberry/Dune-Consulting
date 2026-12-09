import { createPublicClient } from "@/lib/supabase/public";
import { removeTextDashes } from "@/lib/utils";

export type PublishedArticle = {
  id: string;
  title: string;
  slug: string;
  excerpt: string;
  content: string;
  category: string;
  authorName: string;
  featured: boolean;
  seoTitle: string | null;
  seoDescription: string | null;
  publishedAt: string;
  coverImagePath: string | null;
};

const articleSelect =
  "id,title,slug,excerpt,content,category,author_name,featured,seo_title,seo_description,published_at,cover_image_url";

function mapArticle(article: Record<string, unknown>): PublishedArticle {
  return {
    id: String(article.id),
    title: removeTextDashes(String(article.title)),
    slug: String(article.slug),
    excerpt: removeTextDashes(String(article.excerpt ?? "")),
    content: removeTextDashes(String(article.content ?? "")),
    category: removeTextDashes(String(article.category ?? "HSE Insight")),
    authorName: removeTextDashes(
      String(article.author_name ?? "Dune Consulting"),
    ),
    featured: Boolean(article.featured),
    seoTitle: article.seo_title
      ? removeTextDashes(String(article.seo_title))
      : null,
    seoDescription: article.seo_description
      ? removeTextDashes(String(article.seo_description))
      : null,
    publishedAt: String(article.published_at),
    coverImagePath: article.cover_image_url
      ? String(article.cover_image_url)
      : null,
  };
}

export async function getPublishedArticles(limit = 50) {
  const supabase = createPublicClient();
  const { data, error } = await supabase
    .from("articles")
    .select(articleSelect)
    .eq("status", "published")
    .not("published_at", "is", null)
    .order("featured", { ascending: false })
    .order("published_at", { ascending: false })
    .limit(limit);

  if (error) throw new Error(error.message);
  return (data ?? []).map((article) => mapArticle(article));
}

export async function getPublishedArticleBySlug(slug: string) {
  const supabase = createPublicClient();
  const { data, error } = await supabase
    .from("articles")
    .select(articleSelect)
    .eq("status", "published")
    .eq("slug", slug)
    .not("published_at", "is", null)
    .maybeSingle();

  if (error) throw new Error(error.message);
  return data ? mapArticle(data) : null;
}

export function getArticleCoverUrl(
  article: Pick<PublishedArticle, "slug" | "coverImagePath">,
) {
  return article.coverImagePath
    ? `/api/insights/${encodeURIComponent(article.slug)}/cover?v=${encodeURIComponent(article.coverImagePath)}`
    : "/images/insight.jpeg";
}

export function formatArticleDate(value: string) {
  return new Intl.DateTimeFormat("en-NG", {
    dateStyle: "medium",
  }).format(new Date(value));
}
