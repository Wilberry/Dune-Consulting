import { expect, test, type Locator } from "@playwright/test";

test("footer mark draws on entry and replays without hiding its accessible brand", async ({
  page,
}) => {
  await page.goto("/");
  const mark = page.locator("footer [data-footer-mark]");
  await expect(mark).toHaveCount(1);
  const navMark = page.locator("header [data-footer-mark]");
  await expect(navMark).toHaveAttribute("data-drawing", "true");
  await expect(navMark.locator(".dune-mark-helmet")).toHaveCSS(
    "animation-delay",
    "0.9s",
  );
  await expect(page.locator("header .dune-brand-name")).toHaveCSS(
    "animation-name",
    "dune-wordmark-reveal",
  );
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
  await expect(mark.locator(".dune-mark-helmet")).toHaveCSS(
    "animation-delay",
    "0.9s",
  );
  await expect(page.locator("footer .dune-brand-name")).toHaveCSS(
    "animation-name",
    "dune-wordmark-reveal",
  );
  await expect(page.locator("footer .dune-brand-name")).toHaveCSS(
    "animation-delay",
    "1.65s",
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
  const mark = page.locator("footer [data-footer-mark]");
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

test("partner logos loop continuously and still support keyboard access", async ({
  page,
}) => {
  await page.goto("/");
  const shelf = page.getByRole("region", { name: "Partner organisations" });
  await shelf.scrollIntoViewIfNeeded();
  await page.mouse.move(0, 0);
  const track = shelf.locator(".partner-track");
  const first = await track.evaluate((el) => getComputedStyle(el).transform);
  await expect
    .poll(() => track.evaluate((el) => getComputedStyle(el).transform))
    .not.toBe(first);
  await expect(track).toHaveCSS("animation-iteration-count", "infinite");
  const control = page.getByRole("button", {
    name: "Pause partner logo movement",
  });
  await expect(control).toHaveText("");
  await expect(control.locator("svg")).toHaveCount(0);
  await expect(
    page.getByText("Pause partner logos", { exact: true }),
  ).toHaveCount(0);
  await control.click();
  await page.mouse.move(0, 0);
  await expect(control).toHaveAttribute("aria-pressed", "true");
  await expect(track).toHaveCSS("animation-play-state", "paused");
  await control.click();
  await page.mouse.move(0, 0);
  await expect(control).toHaveAttribute("aria-pressed", "false");
  await expect(track).toHaveCSS("animation-play-state", "running");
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

test("membership switch moves continuously in both directions at every breakpoint", async ({
  page,
}) => {
  test.setTimeout(90000);
  for (const width of [320, 390, 768, 1024, 1280, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/");
    if (width < 1280) {
      await page.getByRole("button", { name: "Open navigation menu" }).click();
    } else {
      const header = page.locator("header.dune-header");
      const brand = await header
        .getByRole("link", { name: "Dune Consulting home" })
        .boundingBox();
      const nav = await header
        .getByRole("navigation", { name: "Main navigation" })
        .boundingBox();
      const access = await header
        .getByRole("group", { name: "Membership access" })
        .boundingBox();
      expect(
        brand &&
          nav &&
          access &&
          brand.x + brand.width <= nav.x + 1 &&
          nav.x + nav.width <= access.x + 1,
        `navigation overlap at ${width}px`,
      ).toBeTruthy();
    }
    const access = page.getByRole("group", { name: "Membership access" });
    const thumb = access.getByRole("switch");
    await expect(access).toHaveCSS("background-color", "rgb(245, 180, 0)");
    await expect(access).toHaveCSS("background-image", "none");
    await expect(thumb).toHaveCSS("background-color", "rgb(255, 255, 255)");
    await expect(
      access.getByRole("link", { name: "Register", exact: true }),
    ).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
    await expect(
      access.getByRole("link", { name: "Register", exact: true }),
    ).toHaveAttribute("href", "/dashboard/login?mode=signup");
    const before = await thumb.evaluate((el) => (el as HTMLElement).offsetLeft);
    const recordMovement = async (control: Locator) => {
      // Wait for the selected side to settle, including responsive resize and
      // hydration transitions, before measuring a new user-initiated switch.
      await expect
        .poll(() =>
          control.evaluate((node) => {
            const el = node as HTMLElement;
            const track = el.parentElement!;
            const inset = parseFloat(
              getComputedStyle(track).getPropertyValue("--switch-inset"),
            );
            const target =
              track.dataset.mode === "login"
                ? inset
                : track.clientWidth - el.offsetWidth - inset;
            return Math.abs(el.offsetLeft - target);
          }),
        )
        .toBeLessThan(2);
      await control.evaluate((node) => {
        const element = node as HTMLElement;
        delete element.dataset.motionEvidence;
        const start = element.offsetLeft;
        // Inspect the browser's real CSS transition at specific points in its
        // timeline. This remains reliable when a busy test runner drops frames.
        const sampleTransition = (event: TransitionEvent) => {
          if (event.target !== element || event.propertyName !== "left") return;
          const motion = element
            .getAnimations()
            .find(
              (animation) =>
                animation instanceof CSSTransition &&
                animation.transitionProperty === "left",
            );
          if (!motion || !motion.effect) return;
          const duration = Number(motion.effect.getComputedTiming().duration);
          if (!(duration > 0)) return;
          motion.pause();
          const frames = [0, 0.25, 0.5, 0.75, 1].map((progress) => {
            motion.currentTime = duration * progress;
            return element.offsetLeft;
          });
          if (Math.abs(frames[4] - start) < 30) {
            motion.finish();
            return;
          }
          element.removeEventListener("transitionrun", sampleTransition);
          motion.finish();
          element.dataset.motionEvidence = JSON.stringify({
            start,
            end: frames[4],
            frames,
            seconds: duration / 1000,
          });
        };
        element.addEventListener("transitionrun", sampleTransition);
      });
      await control.click();
      await expect
        .poll(() => control.getAttribute("data-motion-evidence"))
        .not.toBeNull();
      return JSON.parse(
        (await control.getAttribute("data-motion-evidence"))!,
      ) as { start: number; end: number; frames: number[]; seconds: number };
    };
    const checkMotion = (motion: {
      start: number;
      end: number;
      frames: number[];
      seconds: number;
    }) => {
      expect(
        Math.abs(motion.end - motion.start),
        `travel at ${width}px`,
      ).toBeGreaterThan(30);
      const low = Math.min(motion.start, motion.end),
        high = Math.max(motion.start, motion.end);
      expect(
        motion.frames.some((x) => x > low + 5 && x < high - 5),
        `intermediate frame at ${width}px`,
      ).toBeTruthy();
      expect(motion.seconds).toBeGreaterThanOrEqual(0.4);
    };
    const forward = await recordMovement(thumb);
    checkMotion(forward);
    await expect(thumb).toHaveAttribute("aria-checked", "true");
    await expect(
      access.getByRole("link", { name: "Login", exact: true }),
    ).toHaveAttribute("href", "/dashboard/login");
    const reverse = await recordMovement(thumb);
    checkMotion(reverse);
    await expect(thumb).toHaveAttribute("aria-checked", "false");
    expect(Math.abs(reverse.end - before)).toBeLessThan(2);
    await expect(page).toHaveURL(/\/$/);
  }
});

test("about carousel keeps direct image selection and pause controls under reduced motion", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/about");
  const gallery = page.getByRole("region", { name: "Our Story image gallery" });
  await expect(
    gallery.getByRole("button", { name: "Play slideshow" }),
  ).toBeVisible();
  await gallery.getByRole("button", { name: "Show image 3" }).click();
  await expect(
    gallery.getByRole("button", { name: "Show image 3" }),
  ).toHaveAttribute("aria-current", "true");
  await gallery.getByRole("button", { name: "Next image" }).click();
  await expect(
    gallery.getByRole("button", { name: "Show image 4" }),
  ).toHaveAttribute("aria-current", "true");
});

test("home service cards restore navy surfaces and gold icons", async ({
  page,
}) => {
  await page.goto("/");
  const icons = page.locator(".dune-soft-icon");
  await expect(icons).toHaveCount(4);
  for (const icon of await icons.all()) {
    await expect(icon).toHaveCSS("background-color", "rgb(16, 35, 63)");
    await expect(icon.locator("svg")).toHaveCSS("color", "rgb(245, 180, 0)");
    await expect(icon).toHaveCSS("background-image", "none");
  }
});
