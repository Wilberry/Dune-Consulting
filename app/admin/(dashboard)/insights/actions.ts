"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { prepareAdminImage } from "@/lib/admin/uploaded-image";
import { requireStaffUser } from "@/lib/admin/auth";
import { createClient } from "@/lib/supabase/server";
import { articleEditorSchema } from "@/lib/validations";

export type ArticleActionState = {
  status: "idle" | "error";
  message?: string;
  fieldErrors?: Record<string, string[]>;
};

const idSchema = z.uuid();
function nullable(value?: string) {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}

function parseArticle(formData: FormData) {
  return articleEditorSchema.safeParse({
    title: formData.get("title"),
    slug: formData.get("slug"),
    excerpt: formData.get("excerpt"),
    content: formData.get("content"),
    category: formData.get("category"),
    authorName: formData.get("authorName"),
    status: formData.get("status"),
    featured: formData.get("featured") === "on",
    seoTitle: formData.get("seoTitle") || undefined,
    seoDescription: formData.get("seoDescription") || undefined,
  });
}

function safePersistenceErrorCode(error: unknown) {
  if (error && typeof error === "object" && "code" in error) {
    const code = (error as { code?: unknown }).code;
    if (typeof code === "string" && code) return code;
  }

  if (error instanceof Error && error.name) return error.name;
  return "UnknownPersistenceError";
}

function logPersistenceError(
  operation: "create" | "update" | "cover",
  error: unknown,
) {
  console.error(
    `Insights ${operation} failed`,
    safePersistenceErrorCode(error),
  );
}

async function uploadCover(articleId: string, bytes: Buffer) {
  const supabase = await createClient();
  const path = `${articleId}/${randomUUID()}.webp`;
  const { error } = await supabase.storage
    .from("insights")
    .upload(path, bytes, {
      contentType: "image/webp",
      upsert: false,
    });
  if (error) {
    logPersistenceError("cover", error);
    throw new Error("Cover upload failed");
  }
  return path;
}

export async function saveArticle(
  _previousState: ArticleActionState,
  formData: FormData,
): Promise<ArticleActionState> {
  await requireStaffUser();

  const parsed = parseArticle(formData);
  if (!parsed.success) {
    return {
      status: "error",
      message: "Please review the highlighted article fields.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  const suppliedId = formData.get("id");
  const articleId = suppliedId ? idSchema.safeParse(suppliedId) : null;
  if (suppliedId && !articleId?.success) {
    return { status: "error", message: "Invalid article identifier." };
  }

  const supabase = await createClient();
  const existingId = articleId?.success ? articleId.data : null;
  let existingCover: string | null = null;
  let existingSlug: string | null = null;
  let existingPublishedAt: string | null = null;

  if (existingId) {
    const { data, error } = await supabase
      .from("articles")
      .select("cover_image_url,published_at,slug")
      .eq("id", existingId)
      .maybeSingle();
    if (error || !data) {
      logPersistenceError("update", error);
      return { status: "error", message: "The article could not be loaded." };
    }
    existingCover = data.cover_image_url;
    existingSlug = data.slug;
    existingPublishedAt = data.published_at;
  }

  const values = parsed.data;
  const publishedAt =
    values.status === "published"
      ? existingPublishedAt || new Date().toISOString()
      : null;
  const payload = {
    title: values.title,
    slug: values.slug,
    excerpt: values.excerpt,
    content: values.content,
    category: values.category,
    author_name: values.authorName,
    status: values.status,
    featured: values.featured,
    seo_title: nullable(values.seoTitle),
    seo_description: nullable(values.seoDescription),
    published_at: publishedAt,
  };

  const savedId = existingId ?? randomUUID();
  const cover = formData.get("cover");
  let image: Buffer | null = null;
  if (cover instanceof File && cover.size > 0) {
    try {
      image = await prepareAdminImage(cover);
    } catch (error) {
      return { status: "error", message: (error as Error).message };
    }
  }
  let uploadedCover: string | null = null;
  try {
    if (image) {
      uploadedCover = await uploadCover(savedId, image);
    }
  } catch {
    return {
      status: "error",
      message: "The cover could not be uploaded. Check the file and try again.",
    };
  }

  const coverPath =
    uploadedCover ??
    (formData.get("removeCover") === "on" ? null : existingCover);
  const articlePayload = { ...payload, cover_image_url: coverPath };
  const { data: saved, error } = await (
    existingId
      ? supabase.from("articles").update(articlePayload).eq("id", existingId)
      : supabase.from("articles").insert({ ...articlePayload, id: savedId })
  )
    .select("id")
    .maybeSingle();

  if (error || !saved) {
    if (uploadedCover) {
      await supabase.storage.from("insights").remove([uploadedCover]);
    }
    logPersistenceError(existingId ? "update" : "create", error);
    return {
      status: "error",
      message:
        error?.code === "23505"
          ? "That article slug is already in use."
          : "The article could not be saved.",
    };
  }

  // Keep previously stored files so a concurrent editor cannot lose a cover
  // that another save still references.
  if (values.featured) {
    await supabase
      .from("articles")
      .update({ featured: false })
      .neq("id", savedId)
      .eq("featured", true);
  }

  revalidatePath("/admin");
  revalidatePath("/admin/insights");
  revalidatePath("/insights");
  revalidatePath(`/insights/${values.slug}`);
  if (existingSlug && existingSlug !== values.slug) {
    revalidatePath(`/insights/${existingSlug}`);
  }
  redirect(`/admin/insights/${savedId}?saved=1`);
}

export async function deleteArticle(formData: FormData) {
  await requireStaffUser();
  const parsedId = idSchema.safeParse(formData.get("id"));
  if (!parsedId.success) throw new Error("Invalid article identifier.");

  const supabase = await createClient();
  const { data } = await supabase
    .from("articles")
    .select("cover_image_url,slug")
    .eq("id", parsedId.data)
    .maybeSingle();

  const { error } = await supabase
    .from("articles")
    .delete()
    .eq("id", parsedId.data);
  if (error) throw new Error(error.message);

  if (data?.cover_image_url) {
    await supabase.storage.from("insights").remove([data.cover_image_url]);
  }

  revalidatePath("/admin");
  revalidatePath("/admin/insights");
  revalidatePath("/insights");
  if (data?.slug) revalidatePath(`/insights/${data.slug}`);
}
