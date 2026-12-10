import { test, expect as baseExpect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { createClient } from "@supabase/supabase-js";
import { createHash, randomBytes } from "node:crypto";

const enabled = process.env.MEMBERSHIP_E2E_LOCAL === "true";
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const mailUrl = process.env.MEMBERSHIP_E2E_MAIL_URL ?? "";
const adminEmail = process.env.MEMBERSHIP_E2E_ADMIN_EMAIL ?? "";
const editorEmail = process.env.MEMBERSHIP_E2E_EDITOR_EMAIL ?? "";
const staffPassword = process.env.MEMBERSHIP_E2E_STAFF_PASSWORD ?? "";
const memberPassword = "LocalMembershipTest987!";
const expect = baseExpect.configure({ timeout: 15_000 });

test.describe("local membership platform", () => {
  test.skip(!enabled, "Requires isolated local GoTrue, PostgREST and Mailpit.");
  test.setTimeout(90_000);
  test.use({ actionTimeout: 10_000 });
  test.beforeEach(async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
  });

  async function openMemberNavigation(page: Page) {
    const menu = page.getByRole("button", { name: "Open mentee navigation" });
    await page.waitForLoadState("networkidle");
    if (await menu.isVisible()) await menu.click();
    return page.getByRole("navigation", { name: "Member dashboard" });
  }

  async function signIn(page: Page, email: string, password: string) {
    await page.goto("/dashboard/login");
    await page.getByLabel("Email address").fill(email);
    await page.getByLabel("Password", { exact: true }).fill(password);
    await page.getByRole("button", { name: "Sign in to dashboard" }).click();
    await expect(page).toHaveURL(/\/dashboard$/);
  }

  async function saveAndOpenRecord(page: Page, name: string, path: string) {
    const [response] = await Promise.all([
      page.waitForResponse(
        (candidate) =>
          candidate.request().method() === "POST" &&
          new URL(candidate.url()).pathname === path &&
          (candidate.ok() || candidate.status() === 303) &&
          Boolean(candidate.headers()["x-action-redirect"]),
      ),
      page.getByRole("button", { name }).click(),
    ]);
    const next = response.headers()["x-action-redirect"]?.split(";")[0];
    expect(next).toMatch(new RegExp(`^${path}\\?`));
    await page.goto(next!);
  }

  async function openEmailLink(page: Page, email: string, messageType: string) {
    let url = "";
    await expect
      .poll(
        async () => {
          const response = await fetch(
            `${mailUrl}/api/v1/search?query=${encodeURIComponent(`to:${email}`)}`,
          );
          const result = await response.json();
          for (const message of result.messages ?? []) {
            const response = await fetch(
              `${mailUrl}/api/v1/message/${message.ID}`,
            );
            const body = await response.json();
            for (const link of String(body.HTML).matchAll(/href="([^"]+)"/g)) {
              const target = new URL(link[1].replaceAll("&amp;", "&"));
              if (
                target.origin === new URL(supabaseUrl).origin &&
                target.searchParams.get("type") === messageType
              ) {
                url = target.href;
                return true;
              }
            }
          }
          return false;
        },
        { timeout: 15000 },
      )
      .toBe(true);
    await page.goto(url);
  }

  test.beforeAll(() => {
    if (!enabled) return;
    for (const value of [supabaseUrl, mailUrl]) {
      expect(["127.0.0.1", "localhost"]).toContain(new URL(value).hostname);
    }
  });

  test("claims a legacy invitation, persists a session and recovers a password", async ({
    page,
  }, info) => {
    const staff = createClient(
      supabaseUrl,
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    );
    const service = createClient(supabaseUrl, process.env.SUPABASE_SECRET_KEY!);
    const marker = randomBytes(5).toString("hex");
    const email = `member-${marker}@example.com`;
    const code = randomBytes(32).toString("base64url");
    const application = await service
      .from("mentorship_applications")
      .insert({
        email,
        name: "Training Member",
        phone: "+2348000000000",
        status: "accepted",
        selected_package: "Foundation",
      })
      .select("id")
      .single();
    expect(application.error).toBeNull();
    const staffSession = await staff.auth.signInWithPassword({
      email: adminEmail,
      password: staffPassword,
    });
    expect(staffSession.error).toBeNull();
    const invitation = await staff.rpc("issue_mentorship_invitation", {
      p_application_id: application.data!.id,
      p_token_hash: createHash("sha256").update(code).digest("hex"),
    });
    expect(invitation.data).toBe(true);

    const unauthorized = await page.request.post("/api/mentorship/jobs");
    expect(unauthorized.status()).toBe(401);
    await page.goto("/dashboard/programme/classes");
    await expect(page).toHaveURL(/\/dashboard\/login/);
    const legacyAccount = await service.auth.admin.createUser({
      email,
      password: memberPassword,
      email_confirm: true,
    });
    expect(legacyAccount.error).toBeNull();
    await signIn(page, email, memberPassword);
    await expect(
      page.getByRole("heading", { name: "No linked enrolment yet" }),
    ).toBeVisible();
    await page.goto("/dashboard/programme/classes");
    await expect(page).toHaveURL(/\/dashboard$/);

    await page.getByText("I already have an invitation code").click();
    await page.getByLabel(/invitation code/i).fill(code);
    await page
      .getByRole("button", { name: /link accepted application/i })
      .click();
    await expect(page).toHaveURL(/membership=activated/);
    await expect(
      (await openMemberNavigation(page)).getByRole("link", {
        name: "My classes",
        exact: true,
      }),
    ).toBeVisible();
    await page.reload();
    await expect(
      (await openMemberNavigation(page)).getByRole("link", {
        name: "My classes",
        exact: true,
      }),
    ).toBeVisible();
    await page
      .getByRole("navigation", { name: "Member dashboard" })
      .getByRole("link", { name: "Calendar", exact: true })
      .click();
    await expect(
      page.getByRole("heading", { name: "Calendar", exact: true }),
    ).toBeVisible();
    await page.getByRole("link", { name: /^week$/i }).click();
    await expect(page.getByRole("link", { name: /^week$/i })).toHaveAttribute(
      "aria-current",
      "page",
    );
    const result = await new AxeBuilder({ page })
      .include("main")
      .withTags(["wcag2a", "wcag2aa"])
      .analyze();
    expect(
      result.violations.filter((violation) =>
        ["serious", "critical"].includes(violation.impact ?? ""),
      ),
    ).toEqual([]);

    await page.goto("/dashboard");
    await openMemberNavigation(page);
    await page.getByRole("button", { name: "Sign out" }).click();
    await expect(page).toHaveURL(/\/dashboard\/login/);
    await page.getByRole("link", { name: "Forgot your password?" }).click();
    await expect(
      page.getByRole("heading", { name: "Forgot your password?" }),
    ).toBeVisible();
    await page.getByLabel("Email address").fill(email);
    await page.getByRole("button", { name: "Send recovery link" }).click();
    await expect(page.getByRole("status")).toContainText(
      "password recovery link",
    );
    await openEmailLink(page, email, "recovery");
    await expect(
      page.getByRole("heading", { name: "Choose a new password" }),
    ).toBeVisible();
    await page
      .getByLabel("New password", { exact: true })
      .fill(`${memberPassword}x`);
    await page.getByLabel("Confirm password").fill(`${memberPassword}x`);
    await page.getByRole("button", { name: "Update password" }).click();
    await expect(page.getByRole("status")).toContainText(
      "Your password has been updated",
    );
    await signIn(page, email, `${memberPassword}x`);
    const enrolment = await service
      .from("mentorship_enrolments")
      .select("id")
      .eq("application_id", application.data!.id)
      .single();
    expect(enrolment.error).toBeNull();
    const suspension = await staff.rpc("manage_mentorship_enrolment", {
      target_id: enrolment.data!.id,
      new_status: "paused",
      new_cohort_id: null,
    });
    expect(suspension.error).toBeNull();
    await page.goto("/dashboard/programme/classes");
    await expect(page).toHaveURL(/\/dashboard$/);
    await expect(
      (await openMemberNavigation(page)).getByRole("link", {
        name: "My classes",
        exact: true,
      }),
    ).toHaveCount(0);
    info.annotations.push({
      type: "provider",
      description:
        "Verification and recovery delivered by local GoTrue through Mailpit.",
    });
  });

  test("administrator creates a cohort and publishes a class while editors are restricted", async ({
    page,
  }) => {
    await signIn(page, editorEmail, staffPassword);
    await page.goto("/admin/mentorship/programme");
    await expect(page).toHaveURL(/\/admin\?access=restricted/);
    await signIn(page, adminEmail, staffPassword);
    await page.goto("/admin/mentorship/programme");
    await expect(
      page.getByRole("heading", { name: "Cohorts", level: 1 }),
    ).toBeVisible();
    const marker = randomBytes(4).toString("hex");
    const cohort = `Field safety ${marker}`;
    await page.getByLabel(/^Name$/i).fill(cohort);
    await saveAndOpenRecord(page, "Save item", "/admin/mentorship/programme");
    await expect(
      page.getByRole("link", { name: cohort, exact: true }),
    ).toBeVisible({ timeout: 15000 });
    await page.getByRole("link", { name: /^classes$/i }).click();
    const classTitle = `Incident workshop ${marker}`;
    await page.getByLabel(/^Title$/i).fill(classTitle);
    await page.getByLabel(/^Facilitator$/i).fill("Dune Training");
    const starts = new Date(Date.now() + 7 * 24 * 60 * 60_000);
    const ends = new Date(starts.getTime() + 60 * 60_000);
    await page.getByLabel(/Starts at/i).fill(starts.toISOString());
    await page.getByLabel(/Ends at/i).fill(ends.toISOString());
    await page
      .getByRole("combobox", { name: /^status$/i })
      .selectOption("published");
    await page
      .getByRole("combobox", { name: /^cohort$/i })
      .selectOption({ label: cohort });
    await saveAndOpenRecord(page, "Save item", "/admin/mentorship/programme");
    await expect(
      page.getByRole("link", { name: classTitle, exact: true }),
    ).toBeVisible({ timeout: 15000 });

    const service = createClient(supabaseUrl, process.env.SUPABASE_SECRET_KEY!);
    const email = `assigned-${marker}@example.com`;
    const account = await service.auth.admin.createUser({
      email,
      password: memberPassword,
      email_confirm: true,
    });
    expect(account.error).toBeNull();
    const userId = account.data.user!.id;
    const application = await service
      .from("mentorship_applications")
      .insert({
        name: "Assigned training member",
        email,
        phone: "+2348000000000",
        selected_package: "Foundation",
        status: "accepted",
        linked_user_id: userId,
      })
      .select("id")
      .single();
    expect(application.error).toBeNull();
    const enrolment = await service
      .from("mentorship_enrolments")
      .insert({
        application_id: application.data!.id,
        user_id: userId,
        package: "Foundation",
        status: "active",
      })
      .select("id")
      .single();
    expect(enrolment.error).toBeNull();

    await page.goto(
      `/admin/mentorship/members?${new URLSearchParams({ q: email, member: enrolment.data!.id })}`,
    );
    await expect(
      page.getByRole("heading", {
        name: "Assigned training member",
        exact: true,
      }),
    ).toBeVisible();
    await page
      .getByRole("combobox", { name: /^cohort$/i })
      .selectOption({ label: cohort });
    await page.getByText("Review and confirm changes").click();
    await saveAndOpenRecord(
      page,
      "Save membership",
      "/admin/mentorship/members",
    );
    await expect(page.getByText(/cohort changed/i).first()).toBeVisible({
      timeout: 15000,
    });

    await page.goto(
      `/admin/mentorship/programme?section=calendar&date=${starts.toISOString().slice(0, 10)}`,
    );
    const adminCalendar = page.getByRole("region", { name: "Class schedule" });
    await expect(
      adminCalendar.getByRole("link", { name: classTitle }),
    ).toHaveAttribute("href", /section=classes&edit=/);
    await adminCalendar.getByRole("link", { name: /^day$/i }).click();
    await expect(
      adminCalendar.getByRole("link", { name: classTitle }),
    ).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(await page.evaluate(() => window.innerWidth));

    const jobSecret = process.env.MENTORSHIP_JOB_SECRET;
    if (jobSecret) {
      const tick = await page.request.post("/api/mentorship/jobs", {
        headers: { Authorization: `Bearer ${jobSecret}` },
      });
      expect(tick.status()).toBe(200);
      expect(await tick.json()).toHaveProperty("notifications");
    }

    await signIn(page, email, memberPassword);
    await page.goto("/dashboard/programme/classes");
    await expect(
      page.getByRole("heading", { name: classTitle, exact: true }),
    ).toBeVisible();
    await page.goto(
      `/dashboard/programme/calendar?date=${starts.toISOString().slice(0, 10)}`,
    );
    const memberCalendar = page.getByRole("region", { name: "Class schedule" });
    await expect(
      memberCalendar.getByRole("link", { name: classTitle }),
    ).toHaveAttribute("href", /\/dashboard\/programme\/classes#class-/);
    await memberCalendar.getByRole("link", { name: /^agenda$/i }).click();
    await expect(
      memberCalendar.getByRole("link", { name: classTitle }),
    ).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(await page.evaluate(() => window.innerWidth));

    if (jobSecret) {
      await page.goto("/dashboard/notifications");
      await expect(
        page.getByRole("link", { name: "New class published" }),
      ).toBeVisible({ timeout: 10000 });
      await page.getByRole("button", { name: "Mark all as read" }).click();
      await expect(page.getByText("0 unread", { exact: true })).toBeVisible();
    }
  });
  test("direct registration, complimentary upgrades and downloadable verification", async ({
    page,
    browser,
  }, info) => {
    const marker = randomBytes(5).toString("hex");
    const email = `direct-${marker}@example.com`;
    const name = `Ṣadé Adebọ́lá ${marker}`;
    const service = createClient(supabaseUrl, process.env.SUPABASE_SECRET_KEY!);
    const legacy = await service
      .from("mentorship_applications")
      .insert({
        name: "Prior application",
        email,
        phone: "+2348000000000",
        selected_package: "Foundation",
        status: "accepted",
      })
      .select("id")
      .single();
    expect(legacy.error).toBeNull();

    await page.goto("/dashboard/login?mode=signup&plan=Foundation");
    await page.getByLabel("Full name").fill(name);
    await page.getByLabel("Phone number").fill("+2348000000001");
    await page.getByLabel("Email address").fill(email);
    await page.getByLabel("Password", { exact: true }).fill(memberPassword);
    await page
      .getByRole("button", { name: "Create account", exact: true })
      .click();
    await expect(page).toHaveURL(/\/dashboard$/);
    await expect(
      page.getByRole("region", { name: "Your membership" }),
    ).toContainText("Foundation");
    await expect(
      page.getByText("I already have an invitation code"),
    ).toHaveCount(0);
    const messages = await page.request.get(
      `${mailUrl}/api/v1/search?query=${encodeURIComponent(`to:${email}`)}`,
    );
    expect((await messages.json()).messages ?? []).toHaveLength(0);
    const retry = await page.request.post("/api/mentorship/register", {
      headers: { Origin: new URL(page.url()).origin },
      data: {
        name,
        email,
        phone: "+2348000000001",
        password: memberPassword,
        plan: "Elevation",
        website: "",
      },
    });
    expect(retry.status()).toBe(409);

    const application = await service
      .from("mentorship_applications")
      .select("id")
      .eq("email", email)
      .eq("registration_source", "direct")
      .single();
    expect(application.error).toBeNull();
    expect(application.data?.id).not.toBe(legacy.data?.id);
    const enrolment = await service
      .from("mentorship_enrolments")
      .select("id")
      .eq("application_id", application.data!.id)
      .single();
    expect(enrolment.error).toBeNull();

    await (
      await openMemberNavigation(page)
    )
      .getByRole("link", { name: "My plan", exact: true })
      .click();
    await page.getByLabel("Upgrade to").selectOption("Momentum");
    await page
      .getByRole("button", { name: "Upgrade plan", exact: true })
      .click();
    await expect(
      page.getByRole("heading", { name: "Momentum", exact: true }),
    ).toBeVisible();

    // A separate browser context keeps the mentee's session intact.
    const adminContext = await browser.newContext({
      baseURL: info.project.use.baseURL,
    });
    try {
      const admin = await adminContext.newPage();
      await signIn(admin, adminEmail, staffPassword);
      await admin.goto(
        `/admin/mentorship/members?member=${enrolment.data!.id}`,
      );
      await expect(
        admin.getByRole("button", { name: "Issue certificate", exact: true }),
      ).toHaveCount(0);
      await admin.getByLabel("Upgrade to").selectOption("Elevation");
      await admin
        .getByRole("button", { name: "Upgrade without payment", exact: true })
        .click();
      await expect(
        admin.getByText("This member is on the highest plan."),
      ).toBeVisible();
      await admin
        .getByRole("combobox", { name: /^status$/i })
        .selectOption("completed");
      await admin.getByText("Review and confirm changes").click();
      await saveAndOpenRecord(
        admin,
        "Save membership",
        "/admin/mentorship/members",
      );
      await admin
        .getByRole("button", { name: "Issue certificate", exact: true })
        .click();
      await expect(
        admin.getByRole("button", { name: "Revoke certificate", exact: true }),
      ).toBeVisible();

      await page.goto("/dashboard/certificates");
      await expect(page.getByText(name, { exact: false })).toBeVisible();
      const download = await page
        .getByRole("link", { name: "Download PDF" })
        .getAttribute("href");
      expect((await admin.request.get(download!)).status()).toBe(404);
      const pdf = await page.request.get(download!);
      expect(pdf.status()).toBe(200);
      expect(pdf.headers()["content-type"]).toBe("application/pdf");
      const pdfBody = await pdf.body();
      expect(pdfBody.subarray(0, 5).toString()).toBe("%PDF-");
      await info.attach("completion-certificate", {
        body: pdfBody,
        contentType: "application/pdf",
      });
      const verification = await page
        .getByRole("link", { name: "Open verification page" })
        .getAttribute("href");
      const publicContext = await browser.newContext({
        baseURL: info.project.use.baseURL,
      });
      try {
        const visitor = await publicContext.newPage();
        expect((await visitor.request.get(download!)).status()).toBe(401);
        await visitor.goto(verification!);
        await expect(
          visitor.getByRole("heading", { name: "Certificate verified" }),
        ).toBeVisible();
        await expect(visitor.getByText(name, { exact: true })).toBeVisible();
        await expect(visitor.getByText(email, { exact: true })).toHaveCount(0);

        await admin
          .getByRole("button", { name: "Revoke certificate", exact: true })
          .click();
        await expect(
          admin.getByRole("button", { name: "Issue certificate", exact: true }),
        ).toBeVisible();
        await visitor.reload();
        await expect(
          visitor.getByRole("heading", { name: "Certificate revoked" }),
        ).toBeVisible();
        expect((await page.request.get(download!)).status()).toBe(404);
      } finally {
        await publicContext.close();
      }
    } finally {
      await adminContext.close();
    }
  });
});
