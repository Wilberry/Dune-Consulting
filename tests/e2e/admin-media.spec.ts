import { randomUUID } from "node:crypto";
import { expect, test, type Locator } from "@playwright/test";
import sharp from "sharp";

test.use({ video: "off", trace: "off", actionTimeout: 15000 });

const enabled = process.env.MEDIA_E2E_LOCAL === "true";
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const email = process.env.MEMBERSHIP_E2E_ADMIN_EMAIL;
const password = process.env.MEMBERSHIP_E2E_STAFF_PASSWORD;

function loopback(url: string) {
  return new URL(url).hostname === "127.0.0.1";
}

async function fixturePhoto(color: string) {
  return {
    name: "fixture.png",
    mimeType: "image/png",
    buffer: await sharp({
      create: { width: 800, height: 480, channels: 3, background: color },
    })
      .png()
      .toBuffer(),
  };
}

async function decodedImage(image: Locator) {
  await expect(image).toBeVisible();
  await image.scrollIntoViewIfNeeded();
  await expect
    .poll(() => image.evaluate((node: HTMLImageElement) => node.naturalWidth))
    .toBeGreaterThan(0);
}

test.describe("admin media with disposable Supabase Storage", () => {
  test.skip(
    !enabled,
    "Set MEDIA_E2E_LOCAL for the disposable Auth, DB and Storage stack.",
  );
  test.setTimeout(90_000);
  test.beforeEach(async ({ page, baseURL }) => {
    if (
      !baseURL ||
      !supabaseUrl ||
      !loopback(baseURL) ||
      !loopback(supabaseUrl) ||
      !email ||
      !password
    ) {
      throw new Error(
        "The media fixture suite requires a loopback app, loopback Supabase and a fixture admin.",
      );
    }
    await page.goto("/admin/login");
    await page.getByLabel("Email address").fill(email);
    await page.getByLabel("Password", { exact: true }).fill(password);
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await expect(page).toHaveURL(/\/admin\/?$/);
  });

  test("admins publish, replace and remove an Insights cover", async ({
    page,
    browser,
    baseURL,
  }, info) => {
    const slug = "media-fixture-" + randomUUID();
    const title = "Media fixture " + slug.replaceAll("-", " ");
    const visitor = await browser.newContext({
      baseURL,
      viewport: page.viewportSize() ?? undefined,
    });
    const publicPage = await visitor.newPage();
    try {
      await page.goto("/admin/insights/new");
      const fillArticle = async () => {
        await page.getByLabel("Article title").fill(title);
        await page.getByLabel("Slug", { exact: true }).fill(slug);
        await page
          .getByLabel("Excerpt")
          .fill(
            "Disposable cover fixture used to verify the article publishing workflow.",
          );
        await page
          .getByLabel("Article body")
          .fill(
            "This disposable article belongs to the local media regression test. ".repeat(
              4,
            ),
          );
      };
      await fillArticle();
      await page.getByLabel("Upload cover image").setInputFiles({
        name: "invalid.png",
        mimeType: "image/png",
        buffer: Buffer.from("invalid"),
      });
      await page.getByRole("button", { name: "Create article" }).click();
      await expect(page.getByText(/image could not be read/)).toBeVisible();
      await fillArticle();
      await page
        .getByLabel("Upload cover image")
        .setInputFiles(await fixturePhoto("#c42838"));
      await page.getByRole("button", { name: "Create article" }).click();
      await expect(page).toHaveURL(/\/admin\/insights\/[a-z0-9-]+\?saved=1$/);
      await page.reload();
      const adminImage = page.getByAltText("Current cover for " + title, {
        exact: true,
      });
      await decodedImage(adminImage);
      const firstPreview = await adminImage.getAttribute("src");
      expect((await visitor.request.get(firstPreview!)).status()).toBe(404);
      expect(
        (await visitor.request.get(`/api/insights/${slug}/cover`)).status(),
      ).toBe(404);
      await adminImage.screenshot({ path: info.outputPath("draft-cover.png") });

      await page.getByLabel("Status").selectOption("published");
      await page.getByRole("button", { name: "Save article" }).click();
      await expect(
        page.getByText("Published", { exact: true }).first(),
      ).toBeVisible();
      await publicPage.goto(`/insights/${slug}`);
      const cover = publicPage.getByAltText("Cover image for " + title, {
        exact: true,
      });
      await decodedImage(cover);
      const firstPublic = await cover.getAttribute("src");
      await cover.screenshot({
        path: info.outputPath("published-cover-before-replacement.png"),
      });

      await page
        .getByLabel("Upload cover image")
        .setInputFiles(await fixturePhoto("#267553"));
      await page.getByRole("button", { name: "Save article" }).click();
      await expect(adminImage).not.toHaveAttribute("src", firstPreview!);
      await publicPage.reload();
      await decodedImage(cover);
      await expect(cover).not.toHaveAttribute("src", firstPublic!);
      expect((await visitor.request.get(firstPublic!)).status()).toBe(404);
      await cover.screenshot({
        path: info.outputPath("published-cover-after-replacement.png"),
      });

      await page.getByLabel("Remove current cover").check();
      await page.getByRole("button", { name: "Save article" }).click();
      await expect(adminImage).toHaveCount(0);
      await publicPage.reload();
      await decodedImage(cover);
      await expect(cover).not.toHaveAttribute("src", /\/api\/insights\//);
    } finally {
      await visitor.close();
    }
  });

  test("testimonial photos persist, replace and clear on the public homepage", async ({
    page,
    browser,
    baseURL,
  }, info) => {
    const name = "Photo fixture " + randomUUID();
    const visitor = await browser.newContext({
      baseURL,
      viewport: page.viewportSize() ?? undefined,
    });
    const publicPage = await visitor.newPage();
    try {
      await page.goto("/admin/testimonials");
      await page.getByLabel("Client name").fill(name);
      await page.locator('input[name="role"]').fill("Fixture role");
      await page
        .locator('textarea[name="quote"]')
        .fill(
          "This is a disposable locally hosted media verification fixture.",
        );
      await page
        .getByLabel("Upload profile photo")
        .setInputFiles(await fixturePhoto("#c42838"));
      await page.getByRole("button", { name: "Save feedback" }).click();
      const row = page.locator("article").filter({ hasText: name });
      await decodedImage(row.getByAltText(name, { exact: true }));
      await page.reload();
      await decodedImage(row.getByAltText(name, { exact: true }));
      await publicPage.goto("/");
      const photo = publicPage.getByAltText(name, { exact: true });
      await decodedImage(photo);
      const first = await photo.getAttribute("src");
      await photo.screenshot({
        path: info.outputPath("testimonial-before-replacement.png"),
      });
      await row.getByRole("button", { name: "Edit", exact: true }).click();
      await page
        .getByLabel("Upload profile photo")
        .setInputFiles(await fixturePhoto("#267553"));
      await page.getByRole("button", { name: "Update feedback" }).click();
      await expect(row.getByAltText(name, { exact: true })).not.toHaveAttribute(
        "src",
        first!,
      );
      await publicPage.reload();
      await decodedImage(photo);
      await expect(photo).not.toHaveAttribute("src", first!);
      await photo.screenshot({
        path: info.outputPath("testimonial-after-replacement.png"),
      });
      await page.getByLabel("Profile photo URL").fill("");
      await page.getByRole("button", { name: "Update feedback" }).click();
      await expect(row.getByAltText(name, { exact: true })).toHaveCount(0);
      await publicPage.reload();
      await expect(photo).toHaveCount(0);
      await expect(publicPage.getByText(name, { exact: true })).toBeVisible();
    } finally {
      await visitor.close();
    }
  });
  test("portfolio drafts stay private and publication synchronizes a reordered gallery", async ({
    page,
    browser,
    baseURL,
  }, info) => {
    const slug =
      info.project.name === "chromium-mobile"
        ? "afc-staff-retreat"
        : "moonshot-by-techcabal";
    const visitor = await browser.newContext({
      baseURL,
      viewport: page.viewportSize() ?? undefined,
    });
    const publicPage = await visitor.newPage();
    const gallery = publicPage.getByRole("heading", {
      name: "Project gallery",
    });
    const adminUrl = `/admin/portfolio?project=${slug}`;
    const firstAlt = "Synthetic red test photo of the first project scene";
    const secondAlt = "Synthetic green test photo of the second project scene";
    try {
      await visitor.request
        .get(`/api/portfolio/${slug}/01000000-0000-4000-8000-000000000001`)
        .then((response) => expect(response.status()).toBe(404));
      await publicPage.goto(`/portfolio/${slug}`);
      await expect(gallery).toHaveCount(0);
      await publicPage.screenshot({
        path: info.outputPath("portfolio-before.png"),
      });

      await page.goto(adminUrl);
      await expect(page.getByLabel("Add project photos")).toBeEnabled();
      await page
        .getByLabel("Add project photos")
        .setInputFiles([
          await fixturePhoto("#c42838"),
          await fixturePhoto("#267553"),
        ]);
      const first = page
        .getByRole("listitem")
        .filter({ has: page.getByLabel("Alternative text") })
        .nth(0);
      const second = page
        .getByRole("listitem")
        .filter({ has: page.getByLabel("Alternative text") })
        .nth(1);
      await first.getByLabel("Alternative text").fill(firstAlt);
      await second.getByLabel("Alternative text").fill(secondAlt);
      await second
        .getByLabel("Caption")
        .fill("Fixture caption for the second photograph");
      await second.getByRole("button", { name: "Use as cover" }).click();
      await second.getByRole("button", { name: "Move up" }).click();
      await page.getByRole("button", { name: "Save draft" }).click();
      await expect(
        page.getByText("Draft saved. The public gallery is unchanged."),
      ).toBeVisible();
      await page.reload();
      await decodedImage(page.getByAltText(secondAlt, { exact: true }));
      await publicPage.reload();
      await expect(gallery).toHaveCount(0);
      const draftUrl = await page
        .getByAltText(secondAlt, { exact: true })
        .getAttribute("src");
      expect((await visitor.request.get(draftUrl!)).status()).toBe(404);
      await page
        .getByRole("button", { name: "Publish photos", exact: true })
        .click();
      await expect(page.getByText("Portfolio photos published.")).toBeVisible();
      await publicPage.reload();
      await expect(gallery).toBeVisible();
      await decodedImage(
        publicPage.locator("figure").first().getByAltText(secondAlt),
      );
      await expect(publicPage.locator("figure").first()).toContainText(
        "Fixture caption",
      );
      const index = await (
        await visitor.request.get("/api/assets/published")
      ).json();
      expect(index[`/images/projects/${slug}-1.jpg`].alt).toBe(secondAlt);
      expect(
        (
          await visitor.request.get(index[`/images/projects/${slug}-1.jpg`].url)
        ).status(),
      ).toBe(200);
      await publicPage.screenshot({
        path: info.outputPath("portfolio-after.png"),
      });

      await first
        .getByLabel("Replace photo")
        .setInputFiles(await fixturePhoto("#334488"));
      await first
        .getByLabel("Alternative text")
        .fill("Replacement synthetic test photo");
      await page
        .getByRole("button", { name: "Publish photos", exact: true })
        .click();
      await expect(page.getByText("Portfolio photos published.")).toBeVisible();
      await publicPage.reload();
      await decodedImage(
        publicPage
          .locator("figure")
          .first()
          .getByAltText("Replacement synthetic test photo"),
      );
      await page.getByRole("button", { name: "Unpublish photos" }).click();
      await expect(
        page.getByText(/published gallery was removed/),
      ).toBeVisible();
      await publicPage.reload();
      await expect(gallery).toHaveCount(0);
    } finally {
      await visitor.close();
    }
  });
});
