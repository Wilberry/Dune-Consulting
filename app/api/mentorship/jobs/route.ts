import { createHash, timingSafeEqual } from "node:crypto";
import { runNotificationJobs } from "@/lib/mentorship/reminders";
import { runMeetingJobs } from "@/lib/mentorship/meetings/worker";

export const maxDuration = 60;

export async function POST(request: Request) {
  const secret = process.env.MENTORSHIP_JOB_SECRET;
  const digest = (value: string) => createHash("sha256").update(value).digest();
  if (
    !secret ||
    secret.length < 32 ||
    !timingSafeEqual(
      digest(request.headers.get("authorization") ?? ""),
      digest(`Bearer ${secret}`),
    )
  ) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    const [meetings, notifications] = await Promise.all([
      runMeetingJobs(),
      runNotificationJobs(),
    ]);
    return Response.json({ meetings, ...notifications });
  } catch {
    return Response.json({ error: "Job runner unavailable" }, { status: 503 });
  }
}
