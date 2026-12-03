import type { Metadata } from "next";
import { MemberNavigation } from "@/components/mentee/member-navigation";
import Link from "next/link";
import { markMenteeNotificationsRead } from "@/app/dashboard/actions";
import { requireActiveMentee } from "@/lib/mentorship/dashboard";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Member notifications",
  robots: { index: false, follow: false },
};

export default async function NotificationsPage() {
  const { enrolment } = await requireActiveMentee();
  const supabase = await createClient();
  const [feed, unread] = await Promise.all([
    supabase
      .from("mentorship_notifications")
      .select("id,title,detail,link,created_at,read_at")
      .eq("enrolment_id", enrolment.id)
      .order("created_at", { ascending: false })
      .limit(100),
    supabase
      .from("mentorship_notifications")
      .select("id", { count: "exact", head: true })
      .eq("enrolment_id", enrolment.id)
      .is("read_at", null),
  ]);
  if (feed.error || unread.error)
    throw new Error("Notifications could not be loaded.");
  return (
    <main id="main-content" className="bg-off-white min-h-screen px-4 py-8">
      <div className="mx-auto max-w-3xl space-y-5">
        <MemberNavigation
          current="/dashboard/notifications"
          unread={unread.count ?? 0}
        />
        <h1 className="text-navy text-3xl font-extrabold">Notifications</h1>
        <p>{unread.count ?? 0} unread</p>
        {!!unread.count && (
          <form action={markMenteeNotificationsRead}>
            <input type="hidden" name="id" value="all" />
            <button className="bg-navy rounded px-4 py-2 font-semibold text-white">
              Mark all as read
            </button>
          </form>
        )}
        {feed.data.length === 0 && <p>No notifications yet.</p>}
        {feed.data.map((item) => (
          <article
            key={item.id}
            className="border-line space-y-2 rounded-xl border bg-white p-5"
          >
            <h2 className="text-navy text-lg font-bold">
              <Link href={item.link} className="underline">
                {item.title}
              </Link>
            </h2>
            <p>{item.detail}</p>
            <time className="text-muted text-sm" dateTime={item.created_at}>
              {new Date(item.created_at).toLocaleString("en-GB", {
                timeZone: "Africa/Lagos",
              })}
            </time>
            {!item.read_at && (
              <form action={markMenteeNotificationsRead}>
                <input type="hidden" name="id" value={item.id} />
                <button className="text-navy text-sm font-semibold underline">
                  Mark as read
                </button>
              </form>
            )}
          </article>
        ))}
      </div>
    </main>
  );
}
