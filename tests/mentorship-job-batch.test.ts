import assert from "node:assert/strict";
import test from "node:test";
import { runMentorshipJobBatch } from "../lib/mentorship/job-batch";

test("the scheduler waits for a leased notification job after the meeting worker fails", async () => {
  const notification = Promise.withResolvers<{ emails: number }>();
  let settled = false;
  const result = runMentorshipJobBatch(
    async () => {
      throw new Error("meeting worker unavailable");
    },
    () => notification.promise,
  ).finally(() => {
    settled = true;
  });
  const rejected = assert.rejects(result, /meeting worker unavailable/);

  await new Promise<void>((resolve) => setImmediate(resolve));
  assert.equal(settled, false);
  notification.resolve({ emails: 1 });
  await rejected;
});
