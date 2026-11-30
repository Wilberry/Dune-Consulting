import Link from "next/link";

const links = [
  ["/dashboard", "Overview"],
  ["/dashboard/programme/classes", "My classes"],
  ["/dashboard/programme/calendar", "Calendar"],
  ["/dashboard/programme/resources", "Learning resources"],
  ["/dashboard/programme/announcements", "Announcements"],
  ["/dashboard/notifications", "Notifications"],
  ["/dashboard/profile", "My profile"],
] as const;

export function MemberNavigation({
  current,
  active = true,
  unread = 0,
}: {
  current: string;
  active?: boolean;
  unread?: number;
}) {
  return (
    <nav
      aria-label="Member dashboard"
      className="text-navy flex flex-wrap gap-x-4 gap-y-2 text-sm font-semibold"
    >
      {links
        .filter(
          ([url]) =>
            active || url === "/dashboard" || url === "/dashboard/profile",
        )
        .map(([url, label]) => (
          <Link
            key={url}
            href={url}
            prefetch={false}
            aria-current={current === url ? "page" : undefined}
            className={
              current === url
                ? "underline decoration-2 underline-offset-4"
                : "hover:underline"
            }
          >
            {label}
            {url === "/dashboard/notifications" && unread > 0
              ? ` (${unread})`
              : ""}
          </Link>
        ))}
    </nav>
  );
}
