"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { GraduationCap, LogOut, Menu, X } from "lucide-react";
import { logoutMentee } from "@/app/dashboard/actions";
import { Brand } from "@/components/layout/brand";
import { MemberNavigation } from "./member-navigation";

function SignOut() {
  return (
    <form
      action={logoutMentee}
      className="shrink-0 border-t border-white/15 pt-3"
    >
      <button
        type="submit"
        className="focus-visible:outline-amber flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-sm font-semibold text-white/80 hover:bg-white/10 focus-visible:outline-2"
      >
        <LogOut size={17} aria-hidden="true" /> Sign out
      </button>
    </form>
  );
}

export function MemberWorkspace({
  current,
  active,
  unread,
  children,
}: {
  current: string;
  active?: boolean;
  unread?: number;
  children: ReactNode;
}) {
  const drawer = useRef<HTMLDialogElement>(null);
  const drawerClose = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 64rem)");
    const closeOnDesktop = (event: MediaQueryListEvent) => {
      if (event.matches) drawer.current?.close();
    };
    desktop.addEventListener("change", closeOnDesktop);
    return () => desktop.removeEventListener("change", closeOnDesktop);
  }, []);
  const navigation = { current, active, unread };
  const sectionLabels: Record<string, string> = {
    "/dashboard": "Overview",
    "/dashboard/programme/classes": "My classes",
    "/dashboard/programme/calendar": "Calendar",
    "/dashboard/programme/resources": "Learning resources",
    "/dashboard/programme/announcements": "Announcements",
    "/dashboard/notifications": "Notifications",
    "/dashboard/plan": "My plan",
    "/dashboard/certificates": "Certificates",
    "/dashboard/profile": "My profile",
  };
  const close = () => drawer.current?.close();

  return (
    <div className="dune-workspace bg-off-white min-h-screen lg:grid lg:grid-cols-[288px_minmax(0,1fr)]">
      <aside className="dune-workspace-sidebar sticky top-0 hidden h-dvh flex-col gap-5 border-r border-white/5 px-5 py-6 text-white lg:flex">
        <Brand
          variant="footer"
          logoClassName="h-10 w-auto"
          textClassName="text-base"
        />
        <MemberNavigation {...navigation} />
        <SignOut />
      </aside>

      <div className="min-w-0">
        <header className="dune-workspace-topbar sticky top-0 z-40 mx-3 mt-3 flex min-h-16 items-center gap-3 rounded-2xl border px-3 sm:mx-6 sm:px-5 lg:mx-8">
          <button
            type="button"
            aria-label="Open mentee navigation"
            aria-controls="mentee-navigation"
            aria-expanded={open}
            className="border-line text-navy hover:bg-off-white grid size-11 shrink-0 place-items-center rounded-xl border lg:hidden"
            onClick={() => {
              drawer.current?.showModal();
              setOpen(true);
              drawerClose.current?.focus();
            }}
          >
            <Menu size={21} aria-hidden="true" />
          </button>
          <span className="text-navy flex items-center gap-2 text-sm font-bold">
            <GraduationCap size={18} aria-hidden="true" />
            <span>{sectionLabels[current] ?? "Mentee workspace"}</span>
          </span>
        </header>
        <main
          id="main-content"
          className="dune-workspace-content min-w-0 px-4 py-6 sm:px-8 sm:py-8 xl:px-12"
        >
          <div className="mx-auto max-w-6xl space-y-6">{children}</div>
        </main>
      </div>

      <dialog
        ref={drawer}
        id="mentee-navigation"
        aria-label="Mentee navigation"
        onClose={() => setOpen(false)}
        onClick={(event) => {
          if (event.target !== event.currentTarget) return;
          const rect = event.currentTarget.getBoundingClientRect();
          if (
            event.clientX < rect.left ||
            event.clientX > rect.right ||
            event.clientY < rect.top ||
            event.clientY > rect.bottom
          )
            close();
        }}
        className="dune-workspace-drawer text-white"
      >
        <div className="flex h-full flex-col gap-5 p-5">
          <div className="flex items-center justify-between gap-2">
            <Brand
              variant="footer"
              logoClassName="h-9 w-auto"
              textClassName="text-sm"
            />
            <button
              type="button"
              ref={drawerClose}
              onClick={close}
              aria-label="Close mentee navigation"
              className="grid size-11 shrink-0 place-items-center rounded-xl border border-white/10 bg-white/5"
            >
              <X size={20} aria-hidden="true" />
            </button>
          </div>
          <MemberNavigation {...navigation} onNavigate={close} />
          <SignOut />
        </div>
      </dialog>
    </div>
  );
}
