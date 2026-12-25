import Link from "next/link";
import {
  Award,
  BadgeCheck,
  Bell,
  BookOpen,
  CalendarDays,
  GraduationCap,
  LayoutDashboard,
  Megaphone,
  UserRound,
} from "lucide-react";

const groups = [
  {
    title: "Workspace",
    links: [{ href: "/dashboard", label: "Overview", icon: LayoutDashboard }],
  },
  {
    title: "Learning",
    links: [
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
    ],
  },
  {
    title: "Updates",
    links: [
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
    ],
  },
  {
    title: "Account",
    links: [
      {
        href: "/dashboard/plan",
        label: "My plan",
        icon: BadgeCheck,
        protected: true,
      },
      { href: "/dashboard/certificates", label: "Certificates", icon: Award },
      { href: "/dashboard/profile", label: "My profile", icon: UserRound },
    ],
  },
];

export function MemberNavigation({
  current,
  active = true,
  unread = 0,
  onNavigate,
}: {
  current: string;
  active?: boolean;
  unread?: number;
  onNavigate?: () => void;
}) {
  return (
    <nav
      aria-label="Member dashboard"
      className="min-h-0 flex-1 space-y-4 overflow-y-auto p-1"
    >
      {groups.map(({ title, links }) => {
        const visible = links.filter(
          (link) => active || !("protected" in link),
        );
        if (!visible.length) return null;
        return (
          <div key={title} className="space-y-0.5">
            <p className="px-2 pb-1 text-[10px] font-extrabold tracking-[0.15em] text-white/65 uppercase">
              {title}
            </p>
            {visible.map(({ href, label, icon: Icon }) => {
              const selected = current === href;
              return (
                <Link
                  key={href}
                  href={href}
                  prefetch={false}
                  onClick={onNavigate}
                  aria-current={selected ? "page" : undefined}
                  className={`dune-workspace-link focus-visible:outline-amber group flex min-h-11 items-center gap-3 rounded-xl px-3 py-1.5 text-sm font-semibold outline-offset-2 focus-visible:outline-2 ${selected ? "bg-amber text-deep-navy shadow-sm" : "text-white/80 hover:bg-white/10 hover:text-white"}`}
                >
                  <span
                    className={`flex size-8 shrink-0 items-center justify-center rounded-lg ${selected ? "bg-white/25" : "bg-white/5 group-hover:bg-white/10"}`}
                  >
                    <Icon size={17} aria-hidden="true" />
                  </span>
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
          </div>
        );
      })}
    </nav>
  );
}
