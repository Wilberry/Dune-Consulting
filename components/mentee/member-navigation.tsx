import Link from "next/link";
import {
  Bell,
  BookOpen,
  CalendarDays,
  GraduationCap,
  LayoutDashboard,
  Megaphone,
  UserRound,
} from "lucide-react";

const links = [
  { href: "/dashboard", label: "Overview", icon: LayoutDashboard },
  {
    href: "/dashboard/programme/classes",
    label: "My classes",
    icon: GraduationCap,
    protected: true,
  },
  {
    href: "/dashboard/programme/calendar",
    label: "Calendar",
    icon: CalendarDays,
    protected: true,
  },
  {
    href: "/dashboard/programme/resources",
    label: "Learning resources",
    icon: BookOpen,
    protected: true,
  },
  {
    href: "/dashboard/programme/announcements",
    label: "Announcements",
    icon: Megaphone,
    protected: true,
  },
  {
    href: "/dashboard/notifications",
    label: "Notifications",
    icon: Bell,
    protected: true,
  },
  { href: "/dashboard/profile", label: "My profile", icon: UserRound },
];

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
      className="grid grid-cols-2 gap-1.5 sm:grid-cols-4 lg:grid-cols-1 lg:gap-2"
    >
      {links
        .filter((link) => active || !link.protected)
        .map(({ href, label, icon: Icon }) => {
          const selected = current === href;
          return (
            <Link
              key={href}
              href={href}
              prefetch={false}
              aria-current={selected ? "page" : undefined}
              className={`focus-visible:outline-amber flex min-h-10 min-w-0 items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-semibold outline-offset-2 transition focus-visible:outline-2 sm:text-sm lg:min-h-11 lg:px-3 ${
                selected
                  ? "bg-amber text-deep-navy"
                  : "text-white/85 hover:bg-white/10 hover:text-white"
              }`}
            >
              <Icon size={16} aria-hidden="true" className="shrink-0" />
              <span className="min-w-0 flex-1">{label}</span>
              {href === "/dashboard/notifications" && unread > 0 && (
                <span className="text-navy rounded-full bg-white px-1.5 text-xs font-bold">
                  <span className="sr-only">Unread: </span>
                  {unread}
                </span>
              )}
            </Link>
          );
        })}
    </nav>
  );
}
