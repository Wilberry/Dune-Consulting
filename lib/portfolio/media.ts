import { z } from "zod";
import { projects } from "@/data/portfolio";

export const portfolioBucket = "portfolio-media";
export const maxPortfolioPhotos = 12;
export const emptyPortfolioMedia = { coverId: null, photos: [] };

export const portfolioPhotoSchema = z.object({
  id: z.uuid(),
  alt: z.string().trim().min(3).max(180),
  caption: z.string().trim().max(240),
});

export const portfolioMediaSchema = z
  .object({
    coverId: z.uuid().nullable(),
    photos: z.array(portfolioPhotoSchema).max(maxPortfolioPhotos),
  })
  .refine(({ coverId, photos }) => {
    const ids = new Set(photos.map(({ id }) => id));
    return ids.size === photos.length && (!coverId || ids.has(coverId));
  }, "Select a cover from this gallery and use each photo only once.");

export type PortfolioMedia = z.infer<typeof portfolioMediaSchema>;
export function isPortfolioSlug(slug: string) {
  return projects.some((project) => project.slug === slug);
}

export function portfolioPhotoUrl(slug: string, id: string) {
  return `/api/portfolio/${slug}/${id}`;
}

export function portfolioObjectPath(slug: string, id: string) {
  return `${slug}/${id}.webp`;
}
