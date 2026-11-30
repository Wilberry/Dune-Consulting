import "server-only";

export async function emailMentorshipInvitation(
  recipient: string,
  code: string,
  idempotencyKey: string,
) {
  const from = process.env.MENTORSHIP_FROM_EMAIL;
  const key = process.env.RESEND_API_KEY;
  const site = process.env.NEXT_PUBLIC_SITE_URL;
  if (
    !from ||
    !key ||
    !site ||
    (process.env.VERCEL_ENV === "preview" &&
      process.env.ENABLE_PREVIEW_EMAIL_DELIVERY !== "true")
  ) {
    return false;
  }
  try {
    const signIn = new URL("/dashboard/login", site).href;
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
        "Idempotency-Key": `mentorship-invitation/${idempotencyKey}`,
      },
      body: JSON.stringify({
        from,
        to: [recipient.trim()],
        subject: "Your Dune Consulting mentorship invitation",
        text: [
          "Your Dune Consulting mentorship application has been accepted.",
          "",
          `Open the membership portal: ${signIn}`,
          "Create an account or sign in using the email address on your application. Verify your email, then enter this private invitation code in your dashboard.",
          "",
          code,
          "",
          "The code expires after 48 hours. Keep it private.",
        ].join("\n"),
      }),
      signal: AbortSignal.timeout(12_000),
    });
    return response.ok;
  } catch {
    return false;
  }
}
