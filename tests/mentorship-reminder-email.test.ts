import assert from "node:assert/strict";
import test from "node:test";
import { sendRemindersThroughResend } from "../lib/mentorship/reminder-email";

test("Resend reminder retries use a stable job key and a protected dashboard link", async () => {
  const keys: Array<string | null> = [];
  const reminder = {
    apiKey: "fixture-key",
    from: "Dune Consulting <training@example.test>",
    recipient: "member@example.test",
    jobId: "b9dfbbe6-c461-49af-845c-106a6b04a73d",
    title: "Safety <review>",
    time: "20 May 2027, 09:00 (Africa/Lagos)",
    url: "https://example.test/dashboard/programme/classes#class-future",
  };
  const transport: typeof fetch = async (url, request) => {
    assert.equal(url, "https://api.resend.com/emails");
    assert.equal(request?.method, "POST");
    keys.push(new Headers(request?.headers).get("Idempotency-Key"));
    const body = JSON.parse(String(request?.body));
    assert.deepEqual(body.to, [reminder.recipient]);
    assert.ok(body.text.includes(reminder.url));
    assert.ok(body.text.includes(reminder.time));
    assert.ok(body.html.includes("Safety &lt;review&gt;"));
    return Response.json({ id: "mock-delivery-id" });
  };
  await sendRemindersThroughResend(reminder, transport);
  await sendRemindersThroughResend(reminder, transport);
  assert.deepEqual(keys, [
    `mentorship-reminder/${reminder.jobId}`,
    `mentorship-reminder/${reminder.jobId}`,
  ]);
});
