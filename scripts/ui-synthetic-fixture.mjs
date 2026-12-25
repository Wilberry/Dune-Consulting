/**
 * Read-only, loopback-only presentation fixture. Never run against a real provider.
 * Returns fictional identities and records via the actual Supabase client interfaces.
 */
import http from "node:http";
import { createHmac, randomBytes } from "node:crypto";

if (process.env.DUNE_UI_FIXTURE_ACK !== "synthetic-loopback-only") {
  throw new Error("Explicit synthetic-only acknowledgement required.");
}

const port = 3199;
const password = "Dune-fixture-only-2026!";
const secret = randomBytes(32);
const now = new Date().toISOString();
const future = new Date(Date.now() + 3 * 86400000).toISOString();
const end = new Date(Date.now() + 3 * 86400000 + 7200000).toISOString();
const id = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const identities = ["admin", "editor", "mentee", "pending"].map((role, i) => ({
  id: id(i + 1),
  email: `${role}@example.test`,
  full_name: `QA ${role[0].toUpperCase() + role.slice(1)}`,
  role: role === "pending" ? "mentee" : role,
}));
const sessions = new Map();
const clients = new Map(identities.map((person) => [person.email, person]));
const user = (person) => ({
  id: person.id,
  aud: "authenticated",
  role: "authenticated",
  email: person.email,
  email_confirmed_at: now,
  confirmed_at: now,
  created_at: now,
  updated_at: now,
  app_metadata: { provider: "email", providers: ["email"] },
  user_metadata: { full_name: person.full_name },
  identities: [],
});
function session(person) {
  const exp = Math.floor(Date.now() / 1000) + 3600;
  const base64 = (obj) =>
    Buffer.from(JSON.stringify(obj)).toString("base64url");
  const payload = `${base64({ alg: "HS256", typ: "JWT" })}.${base64({ sub: person.id, role: "authenticated", aud: "authenticated", email: person.email, iat: Math.floor(Date.now() / 1000), exp, iss: `http://127.0.0.1:${port}/auth/v1` })}`;
  const token = `${payload}.${createHmac("sha256", secret).update(payload).digest("base64url")}`;
  sessions.set(token, person);
  return {
    access_token: token,
    refresh_token: randomBytes(24).toString("hex"),
    token_type: "bearer",
    expires_in: 3600,
    expires_at: exp,
    user: user(person),
  };
}
const profile = identities[2],
  applicationId = id(10),
  enrolmentId = id(11),
  cohortId = id(12);
const records = {
  articles: [
    {
      id: id(20),
      title: "Synthetic safety briefing",
      slug: "synthetic-safety-briefing",
      excerpt: "A fictional article for UI checks.",
      content: "Safety briefing fixture.",
      cover_image_url: null,
      category: "HSE",
      author_name: "QA writer",
      status: "published",
      featured: false,
      seo_title: "Safety briefing",
      seo_description: "Fictional article",
      published_at: now,
      created_at: now,
      updated_at: now,
    },
  ],
  newsletter_campaigns: [
    {
      id: id(30),
      name: "QA campaign",
      subject: "Fictional newsletter",
      preview_text: "Fixture content",
      content_html: "<p>Fixture content</p>",
      content_text: "Fixture content",
      status: "draft",
      recipient_count: 0,
      created_at: now,
      updated_at: now,
    },
  ],
  mentorship_applications: [
    {
      id: applicationId,
      email: profile.email,
      name: profile.full_name,
      status: "accepted",
      selected_package: "Foundation",
      linked_user_id: profile.id,
      created_at: now,
      updated_at: now,
    },
  ],
  mentorship_enrolments: [
    {
      id: enrolmentId,
      application_id: applicationId,
      user_id: profile.id,
      package: "Foundation",
      status: "active",
      cohort_id: cohortId,
      cohort_name: "QA cohort",
      cohort_start_date: now.slice(0, 10),
      cohort_end_date: future.slice(0, 10),
      enrolled_at: now,
      cohort: { name: "QA cohort" },
      profile: { full_name: profile.full_name, email: profile.email },
      application: {
        name: profile.full_name,
        email: profile.email,
        status: "accepted",
        selected_package: "Foundation",
      },
    },
  ],
  mentorship_cohorts: [
    {
      id: cohortId,
      name: "QA cohort",
      description: "Synthetic cohort",
      package: "Foundation",
      starts_on: now.slice(0, 10),
      ends_on: future.slice(0, 10),
      created_at: now,
    },
  ],
  mentorship_classes: [
    {
      id: id(13),
      cohort_id: cohortId,
      title: "Risk assessment workshop",
      description: "Fictional class for layout checks",
      facilitator: "QA instructor",
      starts_at: future,
      ends_at: end,
      timezone: "Africa/Lagos",
      status: "published",
      online: false,
      reminder_minutes: 60,
      reminder_email: false,
      reminder_in_app: true,
      created_at: now,
    },
  ],
  mentorship_announcements: [
    {
      id: id(14),
      title: "Welcome to the cohort",
      body: "Synthetic programme update.",
      published_at: now,
      cohort_id: cohortId,
      archived_at: null,
      created_at: now,
    },
  ],
  mentorship_resources: [
    {
      id: id(15),
      title: "Workshop checklist",
      description: "Synthetic resource.",
      category: "Safety",
      external_url: null,
      published_at: now,
      cohort_id: cohortId,
      enrolment_id: enrolmentId,
      archived_at: null,
      created_at: now,
    },
  ],
  mentorship_notifications: [
    {
      id: id(16),
      title: "Upcoming class",
      body: "Fictional notification",
      message: "Fictional notification",
      detail: "Fictional notification",
      link: "/dashboard/programme/classes",
      read_at: null,
      enrolment_id: enrolmentId,
      created_at: now,
      kind: "class_reminder",
      href: null,
    },
  ],
  mentorship_programme_settings: [{ id: true, timezone: "Africa/Lagos" }],
  contact_enquiries: [
    {
      id: id(40),
      name: "QA enquiry",
      email: "enquiry@example.test",
      phone: "+2340000000000",
      service: "HSE Training",
      message: "Synthetic enquiry",
      status: "new",
      created_at: now,
      updated_at: now,
    },
  ],
  quote_requests: [
    {
      id: id(41),
      reference_number: "QA-0001",
      name: "QA quote",
      email: "quotes@example.test",
      phone: "+2340000000000",
      company: "Synthetic company",
      service: "HSE Training",
      project_description: "Fictional quote",
      status: "new",
      created_at: now,
      updated_at: now,
    },
  ],
  newsletter_subscribers: [
    {
      id: id(42),
      email: "subscriber@example.test",
      first_name: "QA",
      status: "subscribed",
      deliverability_status: "ok",
      subscribed_at: now,
      created_at: now,
      updated_at: now,
    },
  ],
};
const publicTables = new Set([
  "articles",
  "faq_items",
  "testimonials",
  "portfolio_media",
  "company_contact_settings",
]);
const memberTables = new Set([
  "profiles",
  "mentorship_applications",
  "mentorship_enrolments",
  "mentorship_classes",
  "mentorship_resources",
  "mentorship_announcements",
  "mentorship_notifications",
  "mentorship_programme_settings",
  "mentorship_certificates",
]);
const editorTables = new Set([
  "profiles",
  "articles",
  "faq_items",
  "testimonials",
  ...publicTables,
]);
function selectRows(table, person, url) {
  if (!person && !publicTables.has(table)) return [];
  if (
    person?.role === "mentee" &&
    !memberTables.has(table) &&
    !publicTables.has(table)
  )
    return [];
  if (person?.role === "editor" && !editorTables.has(table)) return [];
  if (table === "profiles") return person ? [person] : [];
  if (
    person?.email === "pending@example.test" &&
    table.startsWith("mentorship_")
  )
    return [];
  let rows = records[table] ?? [];
  for (const [field, value] of url.searchParams) {
    if (
      value.startsWith("eq.") &&
      !field.includes(".") &&
      rows.some((row) => field in row)
    ) {
      rows = rows.filter((row) => String(row[field]) === value.slice(3));
    }
    if (value === "is.null" && rows.some((row) => field in row))
      rows = rows.filter((row) => row[field] == null);
  }
  return rows;
}
let mutations = 0;
http
  .createServer(async (req, res) => {
    const url = new URL(req.url, "http://127.0.0.1:" + port);
    const origin = req.headers.origin;
    if (origin && !/^http:\/\/127\.0\.0\.1:(3100|3101|3102)$/.test(origin)) {
      res.writeHead(403).end();
      return;
    }
    if (origin) res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Access-Control-Allow-Methods", "GET,HEAD,POST,OPTIONS");
    res.setHeader(
      "Access-Control-Allow-Headers",
      req.headers["access-control-request-headers"] ??
        "authorization,apikey,content-type,x-client-info",
    );
    res.setHeader("Access-Control-Expose-Headers", "content-range");
    res.setHeader("Content-Type", "application/json");
    const send = (status, data) => {
      res.statusCode = status;
      res.end(JSON.stringify(data));
    };
    if (req.method === "OPTIONS") {
      res.writeHead(204).end();
      return;
    }
    if (url.pathname === "/fixture/status" && req.method === "GET") {
      send(200, { synthetic: true, mutations });
      return;
    }
    const bearer = req.headers.authorization?.replace(/^Bearer /i, "");
    const person = sessions.get(bearer);
    if (url.pathname === "/auth/v1/token" && req.method === "POST") {
      let raw = "";
      for await (const part of req) {
        raw += part;
        if (raw.length > 4096) {
          send(413, {});
          return;
        }
      }
      let body;
      try {
        body = JSON.parse(raw);
      } catch {
        send(400, {});
        return;
      }
      const account = clients.get(body.email);
      if (!account || body.password !== password) {
        send(400, {
          error: "invalid_grant",
          error_description: "Fixture login rejected",
        });
        return;
      }
      send(200, session(account));
      return;
    }
    if (url.pathname === "/auth/v1/user" && req.method === "GET") {
      if (!person) {
        send(401, { code: "bad_jwt", msg: "Synthetic token required" });
        return;
      }
      send(200, user(person));
      return;
    }
    if (
      url.pathname === "/rest/v1/rpc/mentorship_joinable_class_ids" &&
      req.method === "POST" &&
      person
    ) {
      send(200, []);
      return;
    }
    if (
      url.pathname.startsWith("/rest/v1/") &&
      ["GET", "HEAD"].includes(req.method)
    ) {
      const table = url.pathname.split("/").at(-1);
      const rows = selectRows(table, person, url);
      res.setHeader(
        "Content-Range",
        rows.length ? `0-${rows.length - 1}/${rows.length}` : "*/0",
      );
      if (req.method === "HEAD") {
        res.end();
        return;
      }
      send(
        200,
        req.headers.accept?.includes("vnd.pgrst.object")
          ? (rows[0] ?? null)
          : rows,
      );
      return;
    }
    if (!["GET", "HEAD"].includes(req.method)) mutations++;
    send(405, {
      message: "Synthetic read-only fixture: operation not allowed",
    });
  })
  .listen(port, "127.0.0.1");
