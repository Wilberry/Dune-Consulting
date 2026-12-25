import { expect, test, type Page } from "@playwright/test";
import { supportedRoutes } from "../../data/routes";

const fixture =
  process.env.DUNE_UI_FIXTURE_ACK === "synthetic-loopback-only" &&
  process.env.NEXT_PUBLIC_SUPABASE_URL === "http://127.0.0.1:3199" &&
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ===
    "sb_publishable_synthetic_local_only";
const id = (n: number) =>
  `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const adminRoutes = [
  "/admin",
  "/admin/enquiries",
  "/admin/quotes",
  "/admin/faq",
  "/admin/testimonials",
  "/admin/insights",
  "/admin/insights/new",
  `/admin/insights/${id(20)}`,
  "/admin/portfolio",
  "/admin/settings",
  "/admin/newsletter",
  "/admin/newsletter/campaigns",
  "/admin/newsletter/campaigns/new",
  `/admin/newsletter/campaigns/${id(30)}`,
  "/admin/mentorship/members",
  `/admin/mentorship/members?id=${id(11)}`,
  "/admin/mentorship/programme?section=cohorts",
  "/admin/mentorship/programme?section=classes",
  "/admin/mentorship/programme?section=calendar",
  "/admin/mentorship/programme?section=resources",
  "/admin/mentorship/programme?section=announcements",
  "/admin/mentorship/teams",
];
const memberRoutes = [
  "/dashboard",
  "/dashboard/profile",
  "/dashboard/plan",
  "/dashboard/certificates",
  "/dashboard/notifications",
  "/dashboard/programme/calendar",
  "/dashboard/programme/classes",
  "/dashboard/programme/resources",
  "/dashboard/programme/announcements",
];

async function authenticate(
  page: Page,
  role: "admin" | "editor" | "mentee" | "pending",
) {
  const staff = role === "admin" || role === "editor";
  await page.goto(staff ? "/admin/login" : "/dashboard/login");
  await page
    .getByLabel("Email address", { exact: true })
    .fill(`${role}@example.test`);
  await page
    .getByLabel("Password", { exact: true })
    .fill("Dune-fixture-only-2026!");
  await page
    .getByRole("button", {
      name: staff ? "Sign in" : "Sign in to dashboard",
      exact: true,
    })
    .click();
  await expect(page).toHaveURL(staff ? /\/admin$/ : /\/dashboard$/);
}
async function routeCheck(page: Page, path: string, workspace = false) {
  const response = await page.goto(path);
  expect(response?.status(), path).toBe(200);
  await expect(
    page.getByRole("heading", { level: 1 }).first(),
    path,
  ).toBeVisible();
  if (workspace)
    await expect(page.locator(".dune-workspace"), path).toBeVisible();
  const h1 = await page.getByRole("heading", { level: 1 }).first().innerText();
  expect(h1, path).not.toMatch(
    /temporarily unavailable|could not be loaded|could not be found|could not load this page/i,
  );
  const width = page.viewportSize()?.width ?? 0;
  expect
    .soft(
      await page.evaluate(() => document.documentElement.scrollWidth),
      `${path} at ${width}px`,
    )
    .toBeLessThanOrEqual(width + 1);
}
test.describe("isolated final UI route coverage", () => {
  test.skip(!fixture, "Requires read-only synthetic loopback fixture");
  test("public pages, auth entry and recovery screens", async ({
    page,
    isMobile,
  }) => {
    test.setTimeout(240000);
    await page.emulateMedia({ reducedMotion: "reduce" });
    const routes = [
      "/",
      ...Object.values(supportedRoutes).map((r) => r.path),
      "/insights/synthetic-safety-briefing",
      "/contact",
      "/contact?type=quote",
      "/dashboard/login",
      "/dashboard/login?mode=signup",
      "/dashboard/forgot-password",
      "/dashboard/update-password",
      "/admin/login",
      "/admin/forgot-password",
      "/admin/update-password",
    ];
    for (const width of isMobile ? [390, 320, 768, 1024] : [1440]) {
      await page.setViewportSize({ width, height: 900 });
      for (const route of routes) await routeCheck(page, route);
    }
    const missing = await page.goto("/not-an-approved-route");
    expect(missing?.status()).toBe(404);
    await expect(
      page.getByRole("heading", { name: /could not be found/i }),
    ).toBeVisible();
  });
  test("admin dashboard routes and responsive read-only UI checks", async ({
    page,
    isMobile,
  }) => {
    test.setTimeout(240000);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await authenticate(page, "admin");
    for (const width of isMobile ? [390, 320, 768, 1024] : [1440]) {
      await page.setViewportSize({ width, height: 900 });
      for (const route of adminRoutes) await routeCheck(page, route, true);
    }
    if (isMobile) {
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto("/admin");
      const trigger = page.getByRole("button", {
        name: "Open admin navigation",
      });
      await trigger.click();
      const dialog = page.getByRole("dialog", {
        name: "Mobile admin navigation",
      });
      await expect(dialog).toBeVisible();
      await expect(
        dialog.getByRole("button", { name: "Close admin navigation" }),
      ).toBeFocused();
      await page.keyboard.press("Escape");
      await expect(dialog).not.toBeVisible();
      await expect(trigger).toBeFocused();
    }
  });
  test("active mentee dashboard, calendar and learning screens", async ({
    page,
    isMobile,
  }) => {
    test.setTimeout(240000);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await authenticate(page, "mentee");
    for (const width of isMobile ? [390, 320, 768, 1024] : [1440]) {
      await page.setViewportSize({ width, height: 900 });
      for (const route of memberRoutes) await routeCheck(page, route, true);
    }
    if (isMobile) {
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto("/dashboard");
      const trigger = page.getByRole("button", {
        name: "Open mentee navigation",
      });
      await trigger.click();
      const dialog = page.getByRole("dialog", { name: "Mentee navigation" });
      await expect(dialog).toBeVisible();
      await expect(
        dialog.getByRole("button", { name: "Close mentee navigation" }),
      ).toBeFocused();
      await page.keyboard.press("Escape");
      await expect(dialog).not.toBeVisible();
      await expect(trigger).toBeFocused();
    }
  });
  test("editor and pending member permission-aware navigation", async ({
    page,
    isMobile,
  }) => {
    await authenticate(page, "editor");
    await page.goto("/admin/quotes");
    await expect(page).toHaveURL(/\/admin\?access=restricted/);
    await expect(page.getByRole("status")).toContainText("restricted");
    if (isMobile)
      await page.getByRole("button", { name: "Open admin navigation" }).click();
    await expect(
      page
        .getByRole("navigation", { name: "Admin navigation" })
        .getByRole("link", { name: "Quote Requests" }),
    ).toHaveCount(0);
    if (isMobile) await page.keyboard.press("Escape");
    await page.context().clearCookies();
    await authenticate(page, "pending");
    await expect(
      page.getByRole("heading", { name: "No linked enrolment yet" }),
    ).toBeVisible();
    await page.goto("/dashboard/programme/classes");
    await expect(page).toHaveURL(/\/dashboard$/);
  });
});
