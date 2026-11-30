import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";
import { formatClassTime } from "./programme";

type EmailJob = {
  id: string;
  lease_token: string;
  attempts: number;
  payload: { title: string; starts_at: string; timezone: string; link: string };
};

const escapeHtml = (value: string) =>
  value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");

export async function runNotificationJobs() {
  const db = createAdminClient();
  const { data: notifications, error } = await db.rpc(
    "expand_mentorship_notification_jobs",
    { batch_size: 30 },
  );
  if (error) throw new Error("Notification queue unavailable");

  const site = process.env.NEXT_PUBLIC_SITE_URL;
  const from = process.env.MENTORSHIP_FROM_EMAIL;
  const key = process.env.RESEND_API_KEY;
  const emailEnabled =
    !!site &&
    !!from &&
    !!key &&
    (process.env.VERCEL_ENV !== "preview" ||
      process.env.ENABLE_PREVIEW_EMAIL_DELIVERY === "true");
  if (!emailEnabled)
    return { notifications, emails: 0, emailConfigured: false };

  const { data, error: claimError } = await db.rpc(
    "claim_mentorship_email_jobs",
    { batch_size: 10 },
  );
  if (claimError) throw new Error("Reminder queue unavailable");

  const outcomes = await Promise.all(
    (data as EmailJob[]).map(async (job) => {
      let state = "failed";
      let providerId: string | null = null;
      let lastError: string | null = null;
      try {
        const { data: recipient, error: recipientError } = await db.rpc(
          "mentorship_email_recipient",
          {
            job_id: job.id,
            lease: job.lease_token,
          },
        );
        if (recipientError) throw new Error("recipient_unavailable");
        if (!recipient) {
          state = "cancelled";
        } else {
          const title = job.payload.title;
          const time = `${formatClassTime(job.payload.starts_at, job.payload.timezone)} (${job.payload.timezone})`;
          const url = new URL(job.payload.link, site).href;
          const response = await fetch("https://api.resend.com/emails", {
            method: "POST",
            headers: {
              Authorization: `Bearer ${key}`,
              "Content-Type": "application/json",
              "Idempotency-Key": `mentorship-reminder/${job.id}`,
            },
            body: JSON.stringify({
              from,
              to: [recipient],
              subject: `Class reminder: ${title}`.replace(/[\r\n]/g, " "),
              text: `Dune Consulting Mentorship\n\n${title}\n${time}\n\nView your class: ${url}`,
              html: `<h1>Dune Consulting Mentorship</h1><p><strong>${escapeHtml(title)}</strong></p><p>${escapeHtml(time)}</p><p><a href="${escapeHtml(url)}">View your class</a></p>`,
            }),
            signal: AbortSignal.timeout(12000),
          });
          if (response.ok) {
            const result: { id?: string } = await response.json();
            providerId = result.id ?? null;
            state = "done";
          } else {
            lastError = `resend_${response.status}`;
            if (
              job.attempts < 7 &&
              (response.status === 429 ||
                response.status === 409 ||
                response.status >= 500)
            )
              state = "pending";
          }
        }
      } catch (failure) {
        lastError =
          failure instanceof Error &&
          failure.message === "recipient_unavailable"
            ? "recipient_unavailable"
            : "delivery_unavailable";
        if (job.attempts < 7) state = "pending";
      }

      const { error: saveError } = await db
        .from("mentorship_delivery_jobs")
        .update({
          state,
          provider_id: providerId,
          last_error: lastError,
          due_at: new Date(
            Date.now() + 60_000 * 2 ** Math.min(job.attempts, 7),
          ).toISOString(),
          lease_token: null,
          lease_until: null,
        })
        .eq("id", job.id)
        .eq("lease_token", job.lease_token)
        .eq("state", "running");
      if (saveError) throw new Error("Reminder result could not be saved");
      return state;
    }),
  );
  return {
    notifications,
    emails: outcomes.filter((outcome) => outcome === "done").length,
    emailConfigured: true,
  };
}
