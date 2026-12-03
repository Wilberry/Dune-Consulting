import assert from "node:assert/strict";
import test from "node:test";
import {
  cancelMeeting,
  type MeetingProvider,
} from "../lib/mentorship/meetings/graph";

const meeting = {
  id: "class",
  title: "Safety workshop",
  description: "",
  starts_at: "2026-12-01T10:00:00Z",
  ends_at: "2026-12-01T11:00:00Z",
};

test("a failed deletion retries the remembered Graph event without replaying creation", async () => {
  const operations: string[] = [];
  let remembered: string | null = null;
  const provider: MeetingProvider = {
    async sync(_meeting, transactionId) {
      operations.push(transactionId);
      return { id: "provider-event", joinUrl: null };
    },
    async cancel(id) {
      operations.push(id);
      if (operations.length === 3)
        throw new Error("transient deletion failure");
    },
  };
  const remember = async (id: string) => {
    operations.push("saved");
    remembered = id;
  };
  await assert.rejects(
    cancelMeeting(provider, meeting, "stable-key", null, remember),
  );
  await cancelMeeting(provider, meeting, "stable-key", remembered, remember);
  assert.deepEqual(operations, [
    "stable-key",
    "saved",
    "provider-event",
    "provider-event",
  ]);
});
