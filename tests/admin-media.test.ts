import assert from "node:assert/strict";
import test from "node:test";
import sharp from "sharp";
import {
  maxAdminImageBytes,
  prepareAdminImage,
} from "../lib/admin/uploaded-image";
import { getArticleCoverUrl } from "../lib/insights/articles";
import { ImagePlaceholder } from "../components/ui/image-placeholder";

test("uploaded image bytes are decoded and converted to WebP", async () => {
  const png = await sharp({
    create: { width: 12, height: 12, channels: 3, background: "#dedede" },
  })
    .png()
    .toBuffer();
  const result = await prepareAdminImage(
    new File([new Uint8Array(png)], "photo.png", { type: "image/png" }),
  );
  assert.equal((await sharp(result).metadata()).format, "webp");
});

test("invalid content, unsupported types and oversized images fail before upload", async () => {
  await assert.rejects(
    prepareAdminImage(new File(["invalid"], "fake.png", { type: "image/png" })),
    /could not be read/,
  );
  await assert.rejects(
    prepareAdminImage(
      new File(["invalid"], "image.svg", { type: "image/svg+xml" }),
    ),
    /JPEG/,
  );
  await assert.rejects(
    prepareAdminImage(
      new File([new Uint8Array(maxAdminImageBytes + 1)], "large.png", {
        type: "image/png",
      }),
    ),
    /3 MiB/,
  );
});

test("CMS covers render outside the manifest and replacements receive a new URL", () => {
  const slug = "fixture";
  const previous = getArticleCoverUrl({
    slug,
    coverImagePath: "article/first.webp",
  });
  const next = getArticleCoverUrl({
    slug,
    coverImagePath: "article/second.webp",
  });
  assert.notEqual(previous, next);
  const image = ImagePlaceholder({ src: next, alt: "Fixture cover" });
  assert.equal(image.props.children.props.src, next);
  assert.equal(image.props.children.props.unoptimized, true);
  assert.equal(
    getArticleCoverUrl({ slug, coverImagePath: null }),
    "/images/insight.jpeg",
  );
});
