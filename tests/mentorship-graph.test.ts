import assert from "node:assert/strict";
import test from "node:test";
import {
  createGraphProvider,
  isTeamsUrl,
} from "../lib/mentorship/meetings/graph";

const item = {
  id: "class-id",
  title: "Incident investigation",
  description: "Review the case study.",
  starts_at: "2026-12-10T09:00:00+01:00",
  ends_at: "2026-12-10T10:00:00+01:00",
};
const joinUrl = "https://teams.microsoft.com/l/meetup-join/example";

test("creates a Teams calendar event with its stable transaction key and UTC dates", async () => {
  const provider = createGraphProvider("token", "/me", async (url, options) => {
    assert.equal(url, "https://graph.microsoft.com/v1.0/me/events");
    assert.equal(options?.method, "POST");
    const body = JSON.parse(String(options?.body));
    assert.equal(body.transactionId, "key-1");
    assert.equal(body.onlineMeetingProvider, "teamsForBusiness");
    assert.equal(body.isOnlineMeeting, true);
    assert.deepEqual(body.start, {
      dateTime: "2026-12-10T08:00:00.000",
      timeZone: "UTC",
    });
    return Response.json(
      { id: "event-id", onlineMeeting: { joinUrl } },
      { status: 201 },
    );
  });
  assert.deepEqual(await provider.sync(item, "key-1", null), {
    id: "event-id",
    joinUrl,
  });
});

test("reschedules through PATCH and treats an already deleted event as closed", async () => {
  const methods: string[] = [];
  const provider = createGraphProvider(
    "token",
    "/users/organiser",
    async (url, options) => {
      assert.equal(
        url,
        "https://graph.microsoft.com/v1.0/users/organiser/events/event%2Fid",
      );
      methods.push(String(options?.method));
      if (options?.method === "DELETE")
        return new Response(null, { status: 404 });
      assert.equal(JSON.parse(String(options?.body)).transactionId, undefined);
      return Response.json({ id: "event/id", onlineMeeting: { joinUrl } });
    },
  );
  assert.equal(
    (await provider.sync(item, "key-1", "event/id")).joinUrl,
    joinUrl,
  );
  await provider.cancel("event/id");
  assert.deepEqual(methods, ["PATCH", "DELETE"]);
});

test("does not disclose non-Teams destinations", () => {
  assert.equal(isTeamsUrl(joinUrl), true);
  assert.equal(isTeamsUrl("https://teams.microsoft.com.example.test/"), false);
  assert.equal(isTeamsUrl("https://user@teams.microsoft.com/"), false);
  assert.equal(isTeamsUrl("http://teams.microsoft.com/"), false);
});
