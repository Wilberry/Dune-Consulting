type ReminderEmail = {
  apiKey: string;
  from: string;
  recipient: string;
  jobId: string;
  title: string;
  time: string;
  url: string;
};

const escapeHtml = (value: string) =>
  value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");

export function sendRemindersThroughResend(
  message: ReminderEmail,
  fetcher = fetch,
) {
  const { apiKey, from, recipient, jobId, title, time, url } = message;
  return fetcher("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
      "Idempotency-Key": `mentorship-reminder/${jobId}`,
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
}
