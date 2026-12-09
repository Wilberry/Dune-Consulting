import { expect, test } from "@playwright/test";

test("service pages stay reachable on mobile and tablet", async ({ page }) => {
  test.skip(
    test.info().project.name !== "chromium-desktop",
    "Responsive navigation check runs once with explicit viewports",
  );

  for (const viewport of [
    { width: 390, height: 844 },
    { width: 820, height: 1180 },
  ]) {
    await page.setViewportSize(viewport);
    await page.goto("/");

    await page.getByRole("button", { name: "Open navigation menu" }).click();
    const dialog = page.locator('aside[aria-label="Mobile navigation"]');
    await dialog.getByRole("button", { name: "Services" }).click();

    await dialog.getByRole("link", { name: "Event Safety Management" }).click();
    await expect(page).toHaveURL(/\/services\/event-safety-management$/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      "Event Safety Management",
    );

    await page.goto("/");
    await page.getByRole("link", { name: "Explore Our Services" }).click();
    await expect(page).toHaveURL(/\/services$/);
    await expect(page.getByRole("heading", { level: 1 })).toContainText(
      "Connected HSE support for safer delivery",
    );
  }
});
