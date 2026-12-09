import sharp from "sharp";

export const maxAdminImageBytes = 3 * 1024 * 1024;

const allowedTypes = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
]);

export async function prepareAdminImage(file: File) {
  if (file.size > maxAdminImageBytes) {
    throw new Error("Choose an image that is 3 MiB or smaller.");
  }
  if (!allowedTypes.has(file.type)) {
    throw new Error("Choose a JPEG, PNG, WebP or AVIF image.");
  }

  try {
    const image = sharp(Buffer.from(await file.arrayBuffer()), {
      limitInputPixels: 24_000_000,
    });
    const { format } = await image.metadata();
    if (!format || !["jpeg", "png", "webp", "heif"].includes(format)) {
      throw new Error("Unsupported image format");
    }
    return await image
      .rotate()
      .resize({
        width: 1920,
        height: 1920,
        fit: "inside",
        withoutEnlargement: true,
      })
      .webp({ quality: 82 })
      .toBuffer();
  } catch {
    throw new Error(
      "The image could not be read. Export a valid image and try again.",
    );
  }
}
