export async function runMentorshipJobBatch<T extends object>(
  runMeetings: () => Promise<number>,
  runNotifications: () => Promise<T>,
) {
  // Keep the scheduled invocation alive until both workers finish, including
  // when one fails while the other holds leases or awaits the provider.
  const [meetings, notifications] = await Promise.allSettled([
    runMeetings(),
    runNotifications(),
  ]);

  if (meetings.status === "rejected") throw meetings.reason;
  if (notifications.status === "rejected") throw notifications.reason;

  return { meetings: meetings.value, ...notifications.value };
}
