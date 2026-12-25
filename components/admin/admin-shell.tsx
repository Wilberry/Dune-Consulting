"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  BookOpen,
  CalendarDays,
  FileText,
  LayoutDashboard,
  LogOut,
  Mail,
  Menu,
  Megaphone,
  MessageSquareText,
  Settings,
  Star,
  Users,
  Video,
  X,
} from "lucide-react";
import { Brand } from "@/components/layout/brand";
import { createClient } from "@/lib/supabase/client";
import type { StaffUser } from "@/lib/admin/types";

const navigation = [
  {
    label: "Dashboard",
    href: "/admin",
    icon: LayoutDashboard,
    adminOnly: false,
    group: "Workspace",
  },
  {
    label: "Calendar",
    href: "/admin/mentorship/programme?section=calendar",
    icon: CalendarDays,
    adminOnly: true,
    group: "Workspace",
  },
  {
    label: "Programme",
    href: "/admin/mentorship/programme?section=cohorts",
    icon: BookOpen,
    adminOnly: true,
    group: "Workspace",
  },
  {
    label: "Insights",
    href: "/admin/insights",
    icon: BookOpen,
    adminOnly: false,
    group: "Communication",
  },
  {
    label: "Contact Enquiries",
    href: "/admin/enquiries",
    icon: Mail,
    adminOnly: true,
    group: "Communication",
  },
  {
    label: "Quote Requests",
    href: "/admin/quotes",
    icon: FileText,
    adminOnly: true,
    group: "Communication",
  },
  {
    label: "Members",
    href: "/admin/mentorship/members",
    icon: Users,
    adminOnly: true,
    group: "Administration",
  },
  {
    label: "Announcements",
    href: "/admin/mentorship/programme?section=announcements",
    icon: Megaphone,
    adminOnly: true,
    group: "Communication",
  },
  {
    label: "Microsoft Teams",
    href: "/admin/mentorship/teams",
    icon: Video,
    adminOnly: true,
    group: "Administration",
  },
  {
    label: "Portfolio images",
    href: "/admin/portfolio",
    icon: BookOpen,
    adminOnly: true,
    group: "Administration",
  },
  {
    label: "Newsletter",
    href: "/admin/newsletter",
    icon: Mail,
    adminOnly: true,
    group: "Communication",
  },
  {
    label: "Client Feedback",
    href: "/admin/testimonials",
    icon: Star,
    adminOnly: false,
    group: "Communication",
  },
  {
    label: "FAQ",
    href: "/admin/faq",
    icon: MessageSquareText,
    adminOnly: false,
    group: "Communication",
  },
  {
    label: "Settings",
    href: "/admin/settings",
    icon: Settings,
    adminOnly: false,
    group: "Administration",
  },
];

const navigationGroups = ["Workspace", "Communication", "Administration"];

function isActivePath(pathname: string, search: string, href: string) {
  const [path, query] = href.split("?");
  if (query) {
    const requiredParams = new URLSearchParams(query);
    const currentParams = new URLSearchParams(search);
    return (
      pathname === path &&
      [...requiredParams].every(
        ([key, value]) => currentParams.get(key) === value,
      )
    );
  }
  if (path === "/admin") return pathname === path;
  return pathname === path || pathname.startsWith(`${path}/`);
}

export function AdminShell({
  user,
  children,
}: {
  user: StaffUser;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const pathname = usePathname();
  const search = useSearchParams().toString();
  const router = useRouter();
  const visibleNavigation = navigation.filter(
    (item) => !item.adminOnly || user.role === "admin",
  );
  const displayName = user.fullName || "Dune Consulting Staff";

  async function logout() {
    setLoggingOut(true);
    try {
      const supabase = createClient();
      await supabase.auth.signOut();
      router.replace("/admin/login");
      router.refresh();
    } finally {
      setLoggingOut(false);
    }
  }

  const navigationList = (
    <nav
      className="mt-6 min-h-0 flex-1 space-y-4 overflow-y-auto pr-1"
      aria-label="Admin navigation"
    >
      {navigationGroups.map((label) => {
        const group = visibleNavigation.filter((item) => item.group === label);
        if (!group.length) return null;
        return (
          <div key={label} className="space-y-0.5">
            <p className="px-2 pb-1 text-[10px] font-extrabold tracking-[0.15em] text-white/60 uppercase">
              {label}
            </p>
            {group.map((item) => {
              const Icon = item.icon;
              const active = isActivePath(pathname, search, item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  onClick={() => setOpen(false)}
                  className={`group flex items-center gap-3 rounded-xl px-3 py-1.5 text-sm font-semibold transition-all ${
                    active
                      ? "bg-amber text-deep-navy shadow-sm"
                      : "text-white/70 hover:bg-white/8 hover:text-white"
                  }`}
                >
                  <span
                    className={`flex size-8 items-center justify-center rounded-lg transition ${
                      active
                        ? "bg-white/25"
                        : "bg-white/5 group-hover:bg-white/10"
                    }`}
                  >
                    <Icon size={17} aria-hidden="true" />
                  </span>
                  <span className="min-w-0 flex-1">{item.label}</span>
                </Link>
              );
            })}
          </div>
        );
      })}
    </nav>
  );

  return (
    <div className="dune-workspace bg-off-white min-h-screen lg:grid lg:grid-cols-[288px_minmax(0,1fr)]">
      <aside className="dune-workspace-sidebar sticky top-0 hidden h-dvh flex-col border-r border-white/5 px-5 py-6 lg:flex">
        <div className="px-1">
          <Brand
            variant="footer"
            logoClassName="h-10 w-auto"
            textClassName="text-base"
          />
        </div>

        {navigationList}

        <div className="mt-4 shrink-0 rounded-2xl border border-white/10 bg-white/5 p-4">
          <div className="flex min-w-0 items-center gap-3">
            <div className="relative size-10 shrink-0 overflow-hidden rounded-xl border border-white/15 bg-white/10">
              <Image
                src="/images/executive_portrait.webp"
                alt="Anthony O. Igbinosun"
                fill
                sizes="40px"
                className="object-cover object-top"
              />
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-white">
                {displayName}
              </p>
              <p className="mt-0.5 truncate text-xs text-white/45">
                {user.email}
              </p>
            </div>
          </div>
          <div className="mt-4 flex items-center justify-between gap-3 border-t border-white/10 pt-4">
            <span className="rounded-full bg-white/8 px-2.5 py-1 text-[10px] font-extrabold tracking-[0.1em] text-white/55 uppercase">
              {user.role}
            </span>
            <button
              type="button"
              disabled={loggingOut}
              onClick={logout}
              className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-xs font-bold text-white/65 transition hover:bg-white/10 hover:text-white disabled:opacity-50"
            >
              <LogOut size={15} aria-hidden="true" />
              {loggingOut ? "Signing out…" : "Logout"}
            </button>
          </div>
        </div>
      </aside>

      <div className="min-w-0">
        <header className="dune-workspace-topbar border-line sticky top-0 z-40 flex h-16 items-center justify-between border-b bg-white/90 px-5 backdrop-blur-xl sm:h-[4.5rem] lg:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              className="border-line text-navy rounded-xl border bg-white p-2 shadow-sm lg:hidden"
              aria-label="Open admin navigation"
              aria-expanded={open}
              onClick={() => setOpen(true)}
            >
              <Menu size={22} />
            </button>
            <div className="hidden sm:block">
              <p className="text-navy text-sm font-extrabold">
                Admin Workspace
              </p>
              <p className="text-muted text-xs">Dune Consulting operations</p>
            </div>
          </div>

          <div className="ml-auto flex items-center gap-3">
            <div className="hidden text-right sm:block">
              <p className="text-navy max-w-48 truncate text-sm font-bold">
                {displayName}
              </p>
              <p className="text-muted max-w-48 truncate text-xs">
                {user.email}
              </p>
            </div>
            <div className="relative size-9 overflow-hidden rounded-xl border border-white/20 shadow-sm">
              <Image
                src="/images/executive_portrait.webp"
                alt="Anthony O. Igbinosun"
                fill
                sizes="36px"
                className="object-cover object-top"
              />
            </div>
          </div>
        </header>

        <main id="main-content" className="p-4 sm:p-7 lg:p-8 xl:p-10">
          {children}
        </main>
      </div>

      <div
        className={`bg-deep-navy/55 fixed inset-0 z-50 backdrop-blur-sm transition-opacity lg:hidden ${
          open ? "visible opacity-100" : "invisible opacity-0"
        }`}
        onClick={() => setOpen(false)}
        aria-hidden="true"
      />
      <aside
        className={`bg-deep-navy fixed inset-y-0 left-0 z-[60] flex w-[min(88vw,330px)] flex-col border-r border-white/10 p-5 shadow-2xl transition-transform lg:hidden ${
          open ? "translate-x-0" : "-translate-x-full"
        }`}
        aria-label="Mobile admin navigation"
        aria-hidden={!open}
        inert={!open}
      >
        <div className="flex items-center justify-between">
          <Brand
            variant="footer"
            logoClassName="h-9 w-auto"
            textClassName="text-sm"
          />
          <button
            type="button"
            className="rounded-xl border border-white/10 bg-white/5 p-2 text-white"
            aria-label="Close admin navigation"
            onClick={() => setOpen(false)}
          >
            <X size={20} />
          </button>
        </div>
        {navigationList}
        <button
          type="button"
          disabled={loggingOut}
          onClick={logout}
          className="mt-4 flex w-full shrink-0 items-center justify-center gap-3 rounded-xl border border-white/10 bg-white/5 px-3 py-3 text-sm font-semibold text-white/80 transition hover:bg-white/10 disabled:opacity-50"
        >
          <LogOut size={18} aria-hidden="true" />
          {loggingOut ? "Signing out…" : "Logout"}
        </button>
      </aside>
    </div>
  );
}
