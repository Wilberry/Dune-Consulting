import { z } from "zod";

const graphRoot = "https://graph.microsoft.com/v1.0";

export class MeetingError extends Error {
  constructor(readonly code: string) {
    super(code);
  }
}

export type CalendarMeeting = {
  id: string;
  title: string;
  description: string;
  starts_at: string;
  ends_at: string;
};

export interface MeetingProvider {
  sync(
    meeting: CalendarMeeting,
    transactionId: string,
    providerId: string | null,
  ): Promise<{ id: string; joinUrl: string | null }>;
  cancel(providerId: string): Promise<void>;
}

export function isTeamsUrl(value: string) {
  try {
    const url = new URL(value);
    return (
      url.protocol === "https:" &&
      [
        "teams.microsoft.com",
        "teams.live.com",
        "teams.cloud.microsoft",
      ].includes(url.hostname) &&
      !url.username &&
      !url.password
    );
  } catch {
    return false;
  }
}

export async function graphRequest(
  token: string,
  path: string,
  method = "GET",
  body?: object,
  fetcher = fetch,
) {
  const response = await fetcher(`${graphRoot}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      Prefer: 'IdType="ImmutableId"',
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
    cache: "no-store",
    signal: AbortSignal.timeout(12000),
  });
  if (!response.ok) throw new MeetingError(`graph_${response.status}`);
  return response.status === 204 ? null : response.json();
}

export function createGraphProvider(
  token: string,
  organiserPath: string,
  fetcher = fetch,
): MeetingProvider {
  const path = `${organiserPath}/events`;
  return {
    async sync(meeting, transactionId, providerId) {
      const body = {
        subject: meeting.title,
        body: { contentType: "text", content: meeting.description },
        start: {
          dateTime: new Date(meeting.starts_at).toISOString().slice(0, -1),
          timeZone: "UTC",
        },
        end: {
          dateTime: new Date(meeting.ends_at).toISOString().slice(0, -1),
          timeZone: "UTC",
        },
        ...(providerId
          ? {}
          : {
              transactionId,
              isOnlineMeeting: true,
              onlineMeetingProvider: "teamsForBusiness",
            }),
      };
      const eventPath = providerId
        ? `${path}/${encodeURIComponent(providerId)}`
        : path;
      const event = await graphRequest(
        token,
        eventPath,
        providerId ? "PATCH" : "POST",
        body,
        fetcher,
      );
      const result = z
        .object({
          id: z.string(),
          onlineMeeting: z.object({ joinUrl: z.string() }).nullish(),
        })
        .safeParse(event);
      if (!result.success) throw new MeetingError("invalid_graph_event");
      const joinUrl = result.data.onlineMeeting?.joinUrl;
      return {
        id: result.data.id,
        joinUrl: joinUrl && isTeamsUrl(joinUrl) ? joinUrl : null,
      };
    },
    async cancel(providerId) {
      try {
        await graphRequest(
          token,
          `${path}/${encodeURIComponent(providerId)}`,
          "DELETE",
          undefined,
          fetcher,
        );
      } catch (error) {
        if (!(error instanceof MeetingError) || error.code !== "graph_404")
          throw error;
      }
    },
  };
}

export async function cancelMeeting(
  provider: MeetingProvider,
  meeting: CalendarMeeting,
  transactionId: string,
  providerId: string | null,
  rememberEvent: (id: string) => Promise<void>,
) {
  if (providerId) {
    await provider.cancel(providerId);
    return;
  }

  // Reuse the create transaction ID if Graph accepted the original request
  // before the worker could record its result.
  const event = await provider.sync(meeting, transactionId, null);
  await rememberEvent(event.id);
  await provider.cancel(event.id);
}
