import { z } from "zod";
import { createHash, timingSafeEqual } from "node:crypto";
import { runMentorshipJobBatch } from "@/lib/mentorship/job-batch";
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
  const preview = process.env.VERCEL_ENV === "preview";
  const scope = z.uuid().safeParse(process.env.MENTORSHIP_PREVIEW_JOB_RUN_ID);
  if (preview && !scope.success) {
    return Response.json(
      { error: "Preview job scope is required" },
      { status: 503 },
    );
  }
  const testRun = preview && scope.success ? scope.data : null;

  try {
    return Response.json(
      await runMentorshipJobBatch(
        () => runMeetingJobs(testRun),
        () => runNotificationJobs(testRun),
      ),
    );
  } catch {
    return Response.json({ error: "Job runner unavailable" }, { status: 503 });
  }
}
