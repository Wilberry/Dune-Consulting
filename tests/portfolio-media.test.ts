import assert from "node:assert/strict";
import test from "node:test";
import {
  isPortfolioSlug,
  portfolioMediaSchema,
  portfolioPhotoUrl,
} from "../lib/portfolio/media";
import { ImagePlaceholder } from "../components/ui/image-placeholder";

const first = {
  id: "11000000-0000-4000-8000-000000000001",
  alt: "Approved photograph of the event",
  caption: "Event overview",
};
const second = { ...first, id: "11000000-0000-4000-8000-000000000002" };

test("portfolio captures ordered accessible photos and limits covers to gallery members", () => {
  const result = portfolioMediaSchema.parse({
    coverId: first.id,
    photos: [second, first],
  });
  assert.deepEqual(
    result.photos.map(({ id }) => id),
    [second.id, first.id],
  );
  assert.equal(
    portfolioMediaSchema.safeParse({ coverId: first.id, photos: [second] })
      .success,
    false,
  );
  assert.equal(
    portfolioMediaSchema.safeParse({ coverId: null, photos: [first, first] })
      .success,
    false,
  );
  assert.equal(
    portfolioMediaSchema.safeParse({
      coverId: null,
      photos: [{ ...first, alt: " " }],
    }).success,
    false,
  );
});

test("a versioned publication renders a real image while arbitrary project names are rejected", () => {
  assert.equal(isPortfolioSlug("zedcrest-launchpad"), true);
  assert.equal(isPortfolioSlug("../insights"), false);
  const src = portfolioPhotoUrl("zedcrest-launchpad", first.id);
  const image = ImagePlaceholder({ src, alt: first.alt });
  assert.equal(image.props.children.props.src, src);
  assert.equal(image.props.children.props.alt, first.alt);
  assert.equal(image.props.children.props.unoptimized, true);
});
