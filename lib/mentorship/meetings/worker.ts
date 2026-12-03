import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";
import { getMeetingSession } from "./connection";
import { cancelMeeting, createGraphProvider, MeetingError } from "./graph";

export async function runMeetingJobs(testRun: string | null = null) {
  const db = createAdminClient();
  const { data: jobs, error } = await db.rpc("claim_mentorship_meeting_jobs", {
    job_limit: 3,
    test_run: testRun,
  });
  if (error) throw new MeetingError("meeting_queue_unavailable");

  await Promise.all(
    jobs.map(
      async (job: {
        class_id: string;
        revision: number;
        lease_token: string;
        attempts: number;
        organiser_id: string | null;
        provider_event_id: string | null;
        transaction_id: string;
      }) => {
        const jobUpdate = () => db.from("mentorship_meetings");
        let metadata: Record<string, string | null> = {};
        let state = "failed";
        let errorCode: string | null = null;
        try {
          const { data: meeting, error: readError } = await db
            .from("mentorship_classes")
            .select("id,title,description,starts_at,ends_at,status,online")
            .eq("id", job.class_id)
            .single();
          if (readError) throw new MeetingError("class_read_failed");
          const published =
            meeting.online &&
            ["published", "rescheduled"].includes(meeting.status);
          if (published || job.organiser_id) {
            const { data: allowed, error: scopeError } = await db.rpc(
              "mentorship_worker_class_allowed",
              { target_class: job.class_id, test_run: testRun },
            );
            if (scopeError || !allowed)
              throw new MeetingError("meeting_scope_unavailable");
            const session = await getMeetingSession();
            const { data: bound, error: bindError } = await db.rpc(
              "bind_mentorship_meeting_job",
              {
                target: job.class_id,
                lease: job.lease_token,
                test_run: testRun,
                organiser: session.organiserId,
              },
            );
            if (bindError || !bound)
              throw new MeetingError("organiser_changed");

            const provider = createGraphProvider(session.token, session.path);
            if (published) {
              const event = await provider.sync(
                meeting,
                job.transaction_id,
                job.provider_event_id,
              );
              metadata = {
                provider_event_id: event.id,
                join_url: event.joinUrl,
              };
              if (!event.joinUrl) throw new MeetingError("join_url_pending");
              state = "ready";
            } else {
              await cancelMeeting(
                provider,
                meeting,
                job.transaction_id,
                job.provider_event_id,
                async (id) => {
                  const { data: recovered, error } = await jobUpdate()
                    .update({ provider_event_id: id, join_url: null })
                    .eq("class_id", job.class_id)
                    .eq("lease_token", job.lease_token)
                    .select("class_id")
                    .maybeSingle();
                  if (error || !recovered)
                    throw new MeetingError("meeting_recovery_not_saved");
                },
              );
              metadata = {
                provider_event_id: null,
                join_url: null,
                organiser_id: null,
                transaction_id: crypto.randomUUID(),
              };
              state = "closed";
            }
          } else {
            state = "closed";
          }
        } catch (failure) {
          errorCode =
            failure instanceof MeetingError
              ? failure.code
              : "provider_unavailable";
        }
        const retryAt = new Date(
          Date.now() +
            Math.min(3600, 30 * 2 ** Math.min(job.attempts, 8)) * 1000,
        ).toISOString();
        const { data: saved, error: saveError } = await jobUpdate()
          .update({
            ...metadata,
            state,
            error_code: errorCode,
            retry_at: retryAt,
            lease_token: null,
            lease_until: null,
          })
          .eq("class_id", job.class_id)
          .eq("lease_token", job.lease_token)
          .eq("revision", job.revision)
          .select("class_id");
        if (saveError) throw new MeetingError("meeting_result_not_saved");
        if (!saved?.length) {
          const { error: releaseError } = await jobUpdate()
            .update({ ...metadata, lease_token: null, lease_until: null })
            .eq("class_id", job.class_id)
            .eq("lease_token", job.lease_token);
          if (releaseError)
            throw new MeetingError("meeting_lease_not_released");
        }
      },
    ),
  );
  return jobs.length;
}
