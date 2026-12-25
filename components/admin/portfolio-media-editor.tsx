"use client";

import { useState, useSyncExternalStore } from "react";
import Image from "next/image";
import {
  addPortfolioPhoto,
  savePortfolioMedia,
} from "@/app/admin/(dashboard)/portfolio/actions";
import {
  maxPortfolioPhotos,
  portfolioPhotoUrl,
  type PortfolioMedia,
} from "@/lib/portfolio/media";

const subscribe = () => () => {};

export function PortfolioMediaEditor({
  slug,
  initial,
  revision,
  published,
}: {
  slug: string;
  initial: PortfolioMedia;
  revision: number;
  published: boolean;
}) {
  const [gallery, setGallery] = useState(initial);
  const hydrated = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
  const [busy, setBusy] = useState("");
  const disabled = !hydrated || Boolean(busy);
  const [version, setVersion] = useState(revision);
  const [previews, setPreviews] = useState<Record<string, string>>({});
  const [feedback, setFeedback] = useState("");
  const [failed, setFailed] = useState(false);
  const [isPublished, setPublished] = useState(published);

  async function upload(files: File[], replacing?: string) {
    if (!files.length || busy) return;
    setFeedback("");
    setFailed(false);
    if (
      !replacing &&
      gallery.photos.length + files.length > maxPortfolioPhotos
    ) {
      setFailed(true);
      setFeedback(`Use up to ${maxPortfolioPhotos} photos per project.`);
      return;
    }
    try {
      for (const [index, file] of files.entries()) {
        setBusy(`Uploading photo ${index + 1} of ${files.length}…`);
        if (file.size > 3 * 1024 * 1024)
          throw new Error("Choose photos that are 3 MiB or smaller.");
        const form = new FormData();
        form.set("photo", file);
        const result = await addPortfolioPhoto(slug, form);
        if (!result.id) throw new Error(result.error);
        const { id, preview } = result;
        setPreviews((previous) => ({ ...previous, [id]: preview }));
        setGallery((previous) =>
          replacing
            ? {
                coverId: previous.coverId === replacing ? id : previous.coverId,
                photos: previous.photos.map((photo) =>
                  photo.id === replacing ? { ...photo, id, alt: "" } : photo,
                ),
              }
            : {
                ...previous,
                photos: [...previous.photos, { id, alt: "", caption: "" }],
              },
        );
      }
      setFeedback(
        "Photos ready to review. Add alternative text before saving.",
      );
    } catch (error) {
      setFailed(true);
      setFeedback(
        error instanceof Error ? error.message : "The photo upload failed.",
      );
    } finally {
      setBusy("");
    }
  }

  async function save(mode: "draft" | "publish" | "unpublish") {
    const publish = mode === "publish";
    setBusy(publish ? "Publishing photos…" : "Saving draft…");
    setFeedback("");
    setFailed(false);
    try {
      const result = await savePortfolioMedia(slug, version, gallery, mode);
      if (!result.revision) throw new Error(result.error);
      setVersion(result.revision);
      if (mode !== "draft") setPublished(publish);
      setFeedback(
        publish
          ? "Portfolio photos published."
          : mode === "unpublish"
            ? "The published gallery was removed. The draft was kept."
            : "Draft saved. The public gallery is unchanged.",
      );
    } catch (error) {
      setFailed(true);
      setFeedback(
        error instanceof Error
          ? error.message
          : "The gallery could not be saved.",
      );
    } finally {
      setBusy("");
    }
  }

  function move(index: number, offset: number) {
    const photos = [...gallery.photos];
    const next = index + offset;
    [photos[index], photos[next]] = [photos[next], photos[index]];
    setGallery({ ...gallery, photos });
  }

  return (
    <div className="border-line min-w-0 space-y-4 rounded-2xl border bg-white p-4 sm:p-6">
      <p>
        {isPublished
          ? "A published gallery is live."
          : "Approved static images are shown until publication."}
      </p>
      <label className="block font-semibold">
        Add project photos
        <input
          className="mt-2 block w-full max-w-full min-w-0"
          type="file"
          multiple
          accept="image/jpeg,image/png,image/webp,image/avif"
          disabled={disabled}
          onChange={(event) => {
            const files = Array.from(event.currentTarget.files ?? []);
            event.currentTarget.value = "";
            void upload(files);
          }}
        />
      </label>
      <p className="text-sm">
        JPEG, PNG, WebP or AVIF up to 3 MiB per photo. Publish only approved
        photographs.
      </p>
      <button
        type="button"
        disabled={disabled}
        className="underline"
        onClick={() => setGallery({ ...gallery, coverId: null })}
      >
        Use the approved static cover
      </button>
      <ol className="grid gap-4 md:grid-cols-2">
        {gallery.photos.map((photo, index) => (
          <li key={photo.id} className="space-y-3 rounded border bg-white p-4">
            <Image
              src={
                previews[photo.id] ??
                `${portfolioPhotoUrl(slug, photo.id)}?draft=1`
              }
              alt={photo.alt || `Preview of photo ${index + 1}`}
              unoptimized
              width={400}
              height={240}
              className="h-48 w-full object-contain"
            />
            <label className="block">
              Alternative text
              <input
                value={photo.alt}
                maxLength={180}
                disabled={disabled}
                className="block w-full rounded border p-2"
                onChange={(event) =>
                  setGallery({
                    ...gallery,
                    photos: gallery.photos.map((item) =>
                      item.id === photo.id
                        ? { ...item, alt: event.target.value }
                        : item,
                    ),
                  })
                }
              />
            </label>
            <label className="block">
              Caption
              <input
                value={photo.caption}
                maxLength={240}
                disabled={disabled}
                className="block w-full rounded border p-2"
                onChange={(event) =>
                  setGallery({
                    ...gallery,
                    photos: gallery.photos.map((item) =>
                      item.id === photo.id
                        ? { ...item, caption: event.target.value }
                        : item,
                    ),
                  })
                }
              />
            </label>
            <label className="block">
              Replace photo
              <input
                className="block w-full max-w-full min-w-0"
                type="file"
                accept="image/jpeg,image/png,image/webp,image/avif"
                disabled={disabled}
                onChange={(event) => {
                  const files = Array.from(event.currentTarget.files ?? []);
                  event.currentTarget.value = "";
                  void upload(files, photo.id);
                }}
              />
            </label>
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                disabled={disabled || gallery.coverId === photo.id}
                onClick={() => setGallery({ ...gallery, coverId: photo.id })}
              >
                {gallery.coverId === photo.id
                  ? "Selected cover"
                  : "Use as cover"}
              </button>
              <button
                type="button"
                disabled={disabled || index === 0}
                onClick={() => move(index, -1)}
              >
                Move up
              </button>
              <button
                type="button"
                disabled={disabled || index === gallery.photos.length - 1}
                onClick={() => move(index, 1)}
              >
                Move down
              </button>
              <button
                type="button"
                disabled={disabled}
                onClick={() =>
                  setGallery({
                    coverId:
                      gallery.coverId === photo.id ? null : gallery.coverId,
                    photos: gallery.photos.filter(
                      (item) => item.id !== photo.id,
                    ),
                  })
                }
              >
                Remove
              </button>
            </div>
          </li>
        ))}
      </ol>
      {busy && <p role="status">{busy}</p>}
      {feedback && <p role={failed ? "alert" : "status"}>{feedback}</p>}
      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          disabled={disabled}
          className="border-line min-h-11 rounded-xl border px-4 py-2 text-sm font-semibold"
          onClick={() => void save("draft")}
        >
          Save draft
        </button>
        <button
          type="button"
          disabled={disabled}
          className="dune-button bg-amber text-deep-navy min-h-11 rounded-xl px-4 py-2 text-sm font-bold"
          onClick={() => void save("publish")}
        >
          Publish photos
        </button>
        {isPublished && (
          <button
            type="button"
            disabled={disabled}
            className="border-line min-h-11 rounded-xl border px-4 py-2 text-sm font-semibold"
            onClick={() => void save("unpublish")}
          >
            Unpublish photos
          </button>
        )}
      </div>
    </div>
  );
}
