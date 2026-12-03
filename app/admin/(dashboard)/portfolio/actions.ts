"use server";

import { revalidatePath } from "next/cache";
import { requireAdminUser } from "@/lib/admin/auth";
import { prepareAdminImage } from "@/lib/admin/uploaded-image";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  isPortfolioSlug,
  portfolioBucket,
  portfolioMediaSchema,
  portfolioObjectPath,
} from "@/lib/portfolio/media";

export async function addPortfolioPhoto(slug: string, form: FormData) {
  await requireAdminUser();
  const file = form.get("photo");
  if (!isPortfolioSlug(slug) || !(file instanceof File) || !file.size)
    return { error: "Choose a project and a photo." };
  let bytes: Buffer;
  try {
    bytes = await prepareAdminImage(file);
  } catch (error) {
    return { error: (error as Error).message };
  }

  const id = crypto.randomUUID();
  const storage = createAdminClient().storage.from(portfolioBucket);
  const { error } = await storage.upload(portfolioObjectPath(slug, id), bytes, {
    contentType: "image/webp",
    upsert: false,
  });
  if (error)
    return {
      error: "The photo could not be stored. Check the connection and retry.",
    };
  return { id, preview: `data:image/webp;base64,${bytes.toString("base64")}` };
}

export async function savePortfolioMedia(
  slug: string,
  revision: number,
  input: unknown,
  mode: "draft" | "publish" | "unpublish",
) {
  await requireAdminUser();
  const parsed = portfolioMediaSchema.safeParse(input);
  if (
    !isPortfolioSlug(slug) ||
    !Number.isInteger(revision) ||
    revision < 0 ||
    !["draft", "publish", "unpublish"].includes(mode) ||
    !parsed.success
  ) {
    return {
      error: "Add alternative text for each photo and select a valid cover.",
    };
  }

  const selection = parsed.data;
  const db = createAdminClient();
  const storage = db.storage.from(portfolioBucket);
  const objects = await Promise.all(
    selection.photos.map(({ id }) =>
      storage.info(portfolioObjectPath(slug, id)),
    ),
  );
  if (
    objects.some(
      ({ data, error }) => error || !data || data.contentType !== "image/webp",
    )
  ) {
    return {
      error: "A photo is missing or invalid. Upload it again before saving.",
    };
  }

  const payload = {
    draft: selection,
    revision: revision + 1,
    ...(mode === "publish"
      ? { published: selection, published_at: new Date().toISOString() }
      : mode === "unpublish"
        ? { published: null, published_at: null }
        : {}),
  };
  const { data, error } = await (
    revision
      ? db
          .from("portfolio_media")
          .update(payload)
          .eq("slug", slug)
          .eq("revision", revision)
      : db.from("portfolio_media").insert({ ...payload, slug })
  )
    .select("revision")
    .maybeSingle();
  if (error || !data)
    return {
      error:
        "The gallery was not saved. Reload to check for another editor's changes.",
    };
  revalidatePath("/");
  revalidatePath("/portfolio");
  revalidatePath(`/portfolio/${slug}`);
  return { revision: data.revision as number };
}
