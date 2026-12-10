import type { ReactNode } from "react";
import { LogOut } from "lucide-react";
import { logoutMentee } from "@/app/dashboard/actions";
import { Brand } from "@/components/layout/brand";
import { MemberNavigation } from "./member-navigation";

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
  return (
    <div className="bg-off-white min-h-screen lg:grid lg:grid-cols-[248px_minmax(0,1fr)]">
      <aside className="bg-deep-navy px-3 py-3 text-white sm:px-6 lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col lg:gap-7 lg:overflow-y-auto lg:p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 lg:mb-0">
          <Brand
            variant="footer"
            logoClassName="h-8 w-auto lg:h-10"
            textClassName="text-sm"
          />
          <form action={logoutMentee} className="lg:hidden">
            <button
              type="submit"
              className="flex min-h-10 items-center gap-2 rounded-lg px-2 text-xs font-semibold text-white/85 hover:bg-white/10"
            >
              <LogOut size={15} aria-hidden="true" /> Sign out
            </button>
          </form>
        </div>
        <MemberNavigation current={current} active={active} unread={unread} />
        <form
          action={logoutMentee}
          className="mt-auto hidden border-t border-white/15 pt-4 lg:block"
        >
          <button
            type="submit"
            className="flex min-h-11 w-full items-center gap-2 rounded-lg px-3 text-sm font-semibold text-white/85 hover:bg-white/10"
          >
            <LogOut size={16} aria-hidden="true" /> Sign out
          </button>
        </form>
      </aside>
      <main
        id="main-content"
        className="min-w-0 px-4 py-6 sm:px-8 sm:py-8 xl:px-12"
      >
        <div className="mx-auto max-w-6xl space-y-6">{children}</div>
      </main>
    </div>
  );
}
