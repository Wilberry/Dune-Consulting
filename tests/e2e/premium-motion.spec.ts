import { expect, test } from "@playwright/test";

test("footer mark draws on entry and replays without hiding its accessible brand", async ({
  page,
}) => {
  await page.goto("/");
  const mark = page.locator("[data-footer-mark]");
  await expect(mark).toHaveCount(1);
  await expect(
    page
      .getByRole("contentinfo")
      .getByRole("link", { name: "Dune Consulting home" }),
  ).toBeVisible();
  await expect
    .poll(async () => {
      await mark.evaluate((element) =>
        element.scrollIntoView({ behavior: "instant", block: "center" }),
      );
      return mark.getAttribute("data-drawing");
    })
    .toBe("true");
  await expect(mark.locator(".dune-mark-helmet")).toHaveCSS(
    "animation-name",
    "dune-draw",
  );
  await expect
    .poll(() =>
      mark
        .locator(".dune-mark-goggles")
        .evaluate((el) => getComputedStyle(el).strokeDashoffset),
    )
    .toBe("0px");
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
  await expect(mark).not.toHaveAttribute("data-drawing", "true");
  await expect
    .poll(async () => {
      await mark.evaluate((element) =>
        element.scrollIntoView({ behavior: "instant", block: "center" }),
      );
      return mark.getAttribute("data-drawing");
    })
    .toBe("true");
});

test("reduced motion keeps the footer brand immediately visible", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/about");
  const mark = page.locator("[data-footer-mark]");
  await mark.scrollIntoViewIfNeeded();
  const states = await mark.locator("path").evaluateAll((paths) =>
    paths.map((path) => ({
      animation: getComputedStyle(path).animationName,
      offset: getComputedStyle(path).strokeDashoffset,
    })),
  );
  expect(states).toEqual(Array(3).fill({ animation: "none", offset: "0px" }));
});

test("membership account modes switch in place and retain the entered email", async ({
  page,
}) => {
  await page.goto("/dashboard/login");
  const email = page.getByLabel("Email address", { exact: true });
  await email.fill("motion-test@example.test");
  const group = page.getByRole("group", { name: "Account access mode" });
  await group.getByRole("button", { name: "Create account" }).click();
  await expect(
    page.getByRole("heading", { name: "Create a mentee account" }),
  ).toBeVisible();
  await expect(
    group.getByRole("button", { name: "Create account" }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(email).toHaveValue("motion-test@example.test");
  await group.getByRole("button", { name: "Sign in" }).click();
  await expect(
    page.getByRole("heading", { name: "Mentee sign in" }),
  ).toBeVisible();
  await expect(email).toHaveValue("motion-test@example.test");
  await expect(page).toHaveURL(/\/dashboard\/login$/);
});

test("portfolio shelves are keyboard-scrollable and all items are reachable", async ({
  page,
}) => {
  await page.goto("/");
  const shelf = page.getByRole("region", { name: "Partner organisations" });
  await shelf.focus();
  await expect(shelf).toBeFocused();
  expect(
    await shelf.evaluate(
      (element) => element.scrollWidth > element.clientWidth,
    ),
  ).toBe(true);
  await shelf.evaluate((element) => (element.scrollLeft = element.scrollWidth));
  await expect
    .poll(() => shelf.evaluate((el) => el.scrollLeft))
    .toBeGreaterThan(0);
});

test("public shell and auth layouts fit compact, tablet and desktop screens", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const width of [320, 390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 850 });
    for (const route of [
      "/",
      "/services",
      "/contact",
      "/dashboard/login?mode=signup",
    ]) {
      await page.goto(route);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
        `${route} at ${width}px`,
      ).toBeLessThanOrEqual(width + 1);
    }
  }
});

test("navigation closes cleanly and leaves no off-screen drawer edge", async ({
  page,
  isMobile,
}) => {
  await page.goto("/");
  if (isMobile) {
    const menu = page.getByRole("button", { name: "Open navigation menu" });
    const drawer = page.locator("#dune-mobile-navigation");
    await expect(drawer).toHaveCSS("visibility", "hidden");
    await menu.click();
    await expect(drawer).toHaveCSS("visibility", "visible");
    await page.keyboard.press("Escape");
    await expect(drawer).toHaveCSS("visibility", "hidden");
    await expect(menu).toBeFocused();
    await expect(page.locator("body")).not.toHaveCSS("overflow", "hidden");
  } else {
    const trigger = page.getByRole("button", { name: "Services menu" });
    await trigger.focus();
    await expect(trigger).toHaveAttribute("aria-expanded", "true");
    await page.keyboard.press("Escape");
    await expect(trigger).toHaveAttribute("aria-expanded", "false");
    await expect(trigger).toBeFocused();
  }
});

test("fixed contact shortcut does not cover footer legal links", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await expect
    .poll(async () => {
      await page.evaluate(() =>
        window.scrollTo({
          top: document.documentElement.scrollHeight,
          behavior: "instant",
        }),
      );
      const terms = await page
        .getByRole("contentinfo")
        .getByRole("link", { name: "Terms", exact: true })
        .boundingBox();
      const contact = await page
        .getByRole("link", { name: "Chat with Dune Consulting on WhatsApp" })
        .boundingBox();
      if (!terms || !contact) return false;
      return (
        terms.y >= 0 &&
        terms.y + terms.height <= (page.viewportSize()?.height ?? 0) &&
        (terms.x + terms.width <= contact.x ||
          contact.x + contact.width <= terms.x ||
          terms.y + terms.height <= contact.y ||
          contact.y + contact.height <= terms.y)
      );
    })
    .toBe(true);
});
