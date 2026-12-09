import { expect, test } from "@playwright/test";

const pages = [
  ["home", "/"],
  ["service", "/services/event-safety-management"],
  ["mentorship", "/mentorship"],
  ["portfolio", "/portfolio"],
  ["contact", "/contact"],
] as const;
const viewports = [
  { name: "mobile", width: 390, height: 844 },
  { name: "tablet", width: 768, height: 1024 },
  { name: "desktop", width: 1440, height: 1000 },
];
for (const [name, path] of pages)
  for (const viewport of viewports)
    test(`@visual ${name} ${viewport.name}`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.goto(path);
      await expect(page.locator("main:not([aria-busy='true'])")).toBeVisible();
      await page.evaluate(async () => {
        await document.fonts.ready;
        for (const video of document.querySelectorAll("video")) {
          video.autoplay = false;
          video.pause();
          if (video.currentTime > 0) video.currentTime = 0;
        }
        await Promise.all(
          Array.from(document.images, async (image) => {
            image.loading = "eager";
            await image.decode().catch(() => {});
          }),
        );
      });
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth > window.innerWidth,
        ),
        `${path} must not overflow horizontally at ${viewport.width}px`,
      ).toBe(false);
      await expect(page).toHaveScreenshot(`${name}-${viewport.name}.png`, {
        fullPage: true,
        animations: "disabled",
      });
    });
