"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ClipboardList, Layers3, UsersRound, Video } from "lucide-react";

const destinations = [
  { href: "/admin/mentorship", title: "Applications", icon: ClipboardList },
  { href: "/admin/mentorship/members", title: "Members", icon: UsersRound },
  { href: "/admin/mentorship/programme", title: "Programme", icon: Layers3 },
  { href: "/admin/mentorship/teams", title: "Microsoft Teams", icon: Video },
];

export function MentorshipNavigation() {
  const pathname = usePathname();
  return (
    <nav
      aria-label="Mentorship administration"
      className="border-line grid grid-cols-2 gap-1 rounded-xl border bg-white p-1.5 shadow-sm sm:grid-cols-4"
    >
      {destinations.map(({ href, title, icon: Icon }) => (
        <Link
          key={href}
          href={href}
          aria-current={pathname === href ? "page" : undefined}
          className="text-navy hover:bg-off-white aria-[current=page]:bg-navy flex min-h-11 items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold aria-[current=page]:text-white"
        >
          <Icon size={17} className="shrink-0" aria-hidden="true" />
          {title}
        </Link>
      ))}
    </nav>
  );
}
