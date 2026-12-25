"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { ChevronDown, Menu, X } from "lucide-react";
import { Brand } from "./brand";
import { Container } from "@/components/ui/container";
import { navigation, serviceNavigation } from "@/data/navigation";
import { cn } from "@/lib/utils";

function isNavigationItemActive(pathname: string, href: string) {
  if (href === "/") return pathname === "/";
  if (href === "#") {
    return pathname === "/services" || pathname.startsWith("/services/");
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function Header() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [servicesOpen, setServicesOpen] = useState(false);
  const [desktopServicesOpen, setDesktopServicesOpen] = useState(false);
  const desktopServicesButton = useRef<HTMLButtonElement>(null);
  const [scrolled, setScrolled] = useState(false);
  const [authMode, setAuthMode] = useState<"register" | "login">("register");
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const mobileDialogRef = useRef<HTMLElement>(null);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [open]);
  useEffect(() => {
    if (!open) return;
    const focusDrawer = () => {
      if (!mobileDialogRef.current?.contains(document.activeElement))
        closeButtonRef.current?.focus();
    };
    focusDrawer();
    const focusFrame = window.requestAnimationFrame(focusDrawer);
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        menuButtonRef.current?.focus();
      }
      if (event.key === "Tab") {
        const focusable =
          mobileDialogRef.current?.querySelectorAll<HTMLElement>(
            "a[href], button:not([disabled])",
          );
        if (!focusable?.length) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.cancelAnimationFrame(focusFrame);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);
  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 64rem)");
    const reset = (event: MediaQueryListEvent) => {
      if (event.matches) {
        setOpen(false);
        setServicesOpen(false);
      } else {
        setDesktopServicesOpen(false);
      }
    };
    desktop.addEventListener("change", reset);
    return () => desktop.removeEventListener("change", reset);
  }, []);
  return (
    <>
      <header
        className={cn(
          "site-header-enter dune-header sticky top-0 z-50 -mb-[80px] px-3 pt-4 sm:-mb-[92px] sm:px-5 sm:pt-5",
          scrolled && "dune-header-scrolled",
        )}
      >
        <Container
          className={cn(
            "dune-header-glass mx-auto flex h-16 max-w-[1280px] items-center justify-between rounded-2xl border border-white/25 px-3 sm:h-[4.5rem] sm:px-5",
          )}
        >
          <Brand
            variant="footer"
            logoClassName="h-10 w-auto sm:h-11"
            textClassName="text-sm font-semibold text-white sm:text-base md:text-lg"
          />
          <nav
            className="hidden items-center gap-1 lg:flex"
            aria-label="Main navigation"
          >
            {navigation.map((item) => {
              const active = isNavigationItemActive(pathname, item.href);
              return item.label === "Services" ? (
                <div
                  key={item.href}
                  className="relative"
                  onMouseEnter={() => setDesktopServicesOpen(true)}
                  onMouseLeave={(event) => {
                    if (!event.currentTarget.contains(document.activeElement))
                      setDesktopServicesOpen(false);
                  }}
                  onBlur={(event) => {
                    if (!event.currentTarget.contains(event.relatedTarget))
                      setDesktopServicesOpen(false);
                  }}
                  onKeyDown={(event) => {
                    if (event.key === "Escape") {
                      event.stopPropagation();
                      desktopServicesButton.current?.focus();
                      setDesktopServicesOpen(false);
                    }
                  }}
                >
                  <button
                    type="button"
                    className={cn(
                      "flex items-center gap-1 rounded-full border px-2.5 py-2.5 text-sm font-semibold text-white/90 transition-colors hover:bg-white/10 hover:text-white",
                      active
                        ? "border-amber bg-amber/15 text-amber"
                        : "border-transparent",
                    )}
                    ref={desktopServicesButton}
                    onFocus={() => setDesktopServicesOpen(true)}
                    onClick={() => setDesktopServicesOpen(true)}
                    aria-expanded={desktopServicesOpen}
                    aria-controls="desktop-services-menu"
                    aria-label="Services menu"
                    aria-current={active ? "page" : undefined}
                  >
                    Services
                    <ChevronDown size={14} aria-hidden="true" />
                  </button>
                  <div
                    id="desktop-services-menu"
                    aria-hidden={!desktopServicesOpen}
                    inert={!desktopServicesOpen}
                    className={cn(
                      "border-line absolute top-full left-0 w-72 rounded-2xl border bg-white p-2 shadow-xl transition-[opacity,transform,visibility] duration-200",
                      desktopServicesOpen
                        ? "visible translate-y-0 opacity-100"
                        : "invisible translate-y-2 opacity-0",
                    )}
                  >
                    {serviceNavigation.map((sub) => (
                      <Link
                        prefetch={false}
                        key={sub.href}
                        onClick={() => setDesktopServicesOpen(false)}
                        className="hover:bg-off-white hover:text-navy block rounded px-4 py-3 text-sm font-semibold"
                        href={sub.href}
                      >
                        {sub.label}
                      </Link>
                    ))}
                  </div>
                </div>
              ) : (
                <Link
                  prefetch={false}
                  key={item.href}
                  className={cn(
                    "rounded-full border px-2.5 py-2.5 text-sm font-semibold text-white/90 transition-colors hover:bg-white/10 hover:text-white",
                    active
                      ? "border-amber bg-amber/15 text-amber"
                      : "border-transparent",
                  )}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
          <MembershipAccess
            mode={authMode}
            onModeChange={setAuthMode}
            className="hidden w-44 lg:flex"
          />
          <button
            ref={menuButtonRef}
            className="flex h-10 w-10 items-center justify-center rounded p-2 text-white lg:hidden"
            onClick={() => setOpen(true)}
            aria-label="Open navigation menu"
            aria-expanded={open}
            aria-controls="dune-mobile-navigation"
          >
            <Menu size={24} />
          </button>
        </Container>
      </header>
      <div
        className={cn(
          "bg-deep-navy/50 fixed inset-0 z-[60] transition-opacity lg:hidden",
          open ? "visible opacity-100" : "invisible opacity-0",
        )}
        onClick={() => {
          setOpen(false);
          menuButtonRef.current?.focus();
        }}
        aria-hidden="true"
      />
      <aside
        ref={mobileDialogRef}
        className={cn(
          "dune-mobile-drawer fixed inset-y-2 right-2 z-[70] flex w-[min(calc(100vw-1rem),390px)] flex-col overflow-y-auto overscroll-contain rounded-3xl border border-white/75 p-5 lg:hidden",
          open ? "visible translate-x-0" : "invisible translate-x-[110%]",
        )}
        id="dune-mobile-navigation"
        aria-label="Mobile navigation"
        aria-hidden={!open}
        role="dialog"
        aria-modal="true"
        inert={!open}
      >
        <div className="flex items-center justify-between">
          <Brand
            logoClassName="h-10 w-auto"
            textClassName="text-sm font-semibold"
          />
          <button
            ref={closeButtonRef}
            className="text-navy rounded p-2"
            onClick={() => {
              setOpen(false);
              menuButtonRef.current?.focus();
            }}
            aria-label="Close navigation menu"
          >
            <X />
          </button>
        </div>
        <nav
          className="mt-7 flex flex-col gap-1"
          aria-label="Mobile main navigation"
        >
          {navigation.map((item) => {
            const active = isNavigationItemActive(pathname, item.href);
            return item.label === "Services" ? (
              <div key={item.href}>
                <button
                  className={cn(
                    "flex w-full items-center justify-between rounded-md border px-3 py-4 text-left font-bold",
                    active
                      ? "border-amber bg-amber/10 text-navy"
                      : "text-navy border-transparent",
                  )}
                  onClick={() => setServicesOpen(!servicesOpen)}
                  aria-expanded={servicesOpen}
                  aria-current={active ? "page" : undefined}
                >
                  Services
                  <ChevronDown
                    className={cn(
                      "transition-transform",
                      servicesOpen && "rotate-180",
                    )}
                    size={18}
                  />
                </button>
                {servicesOpen && (
                  <div className="mt-3 overflow-hidden rounded-xl border border-white/30 bg-white/45 shadow-[0_10px_30px_rgba(15,35,68,0.10)] backdrop-blur-xl supports-[backdrop-filter]:bg-white/35">
                    {serviceNavigation.map((sub) => (
                      <Link
                        prefetch={false}
                        key={sub.href}
                        onClick={() => setOpen(false)}
                        className="block border-b border-white/30 px-5 py-4 text-base font-medium text-[#0F2344] transition-colors last:border-b-0 hover:bg-white/35 focus:bg-white/35"
                        href={sub.href}
                      >
                        {sub.label}
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <Link
                prefetch={false}
                key={item.href}
                onClick={() => setOpen(false)}
                className={cn(
                  "rounded-md border px-3 py-4 font-bold",
                  active
                    ? "border-amber bg-amber/10 text-navy"
                    : "text-navy border-transparent",
                )}
                href={item.href}
                aria-current={active ? "page" : undefined}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>
        <MembershipAccess
          mode={authMode}
          onModeChange={setAuthMode}
          className="mx-auto mt-7 flex w-full max-w-[342px] shrink-0"
          onNavigate={() => setOpen(false)}
          variant="light"
        />
      </aside>
    </>
  );
}

function MembershipAccess({
  mode,
  onModeChange,
  className,
  onNavigate,
  variant = "dark",
}: {
  mode: "register" | "login";
  onModeChange: (mode: "register" | "login") => void;
  className?: string;
  onNavigate?: () => void;
  variant?: "dark" | "light";
}) {
  const isLogin = mode === "login";
  const label = isLogin ? "Login" : "Register";
  const isLight = variant === "light";

  return (
    <div
      role="group"
      aria-label="Membership access"
      className={cn(
        isLight
          ? "border-navy/15 to-amber/20 hover:border-navy/25 relative h-12 items-center rounded-full border bg-gradient-to-br from-white/95 via-white/80 p-1 shadow-[inset_0_1px_0_rgba(255,255,255,0.8),0_8px_24px_rgba(15,35,68,0.14)] backdrop-blur-2xl transition-all"
          : "to-amber/25 hover:to-amber/30 relative h-12 items-center rounded-full border border-white/35 bg-gradient-to-br from-white/25 via-white/10 p-1 shadow-[inset_0_1px_0_rgba(255,255,255,0.28),0_8px_24px_rgba(3,12,25,0.2)] backdrop-blur-2xl transition-all hover:border-white/50 hover:from-white/30 hover:via-white/15",
        className,
      )}
    >
      <Link
        prefetch={false}
        href={isLogin ? "/dashboard/login" : "/dashboard/login?mode=signup"}
        onClick={onNavigate}
        className={cn(
          "absolute inset-y-1 flex items-center justify-center rounded-full text-sm font-extrabold transition-colors",
          isLight
            ? "bg-amber text-deep-navy hover:bg-amber-hover shadow-sm"
            : "hover:text-amber text-white",
        )}
        style={
          isLogin
            ? { left: "44px", right: "4px" }
            : { left: "4px", right: "44px" }
        }
      >
        {label}
      </Link>
      <button
        type="button"
        role="switch"
        aria-label={`Switch to ${isLogin ? "register" : "login"}`}
        aria-checked={isLogin}
        onClick={() => onModeChange(isLogin ? "register" : "login")}
        className={cn(
          "border-amber-hover absolute top-1 flex size-10 items-center justify-center rounded-full border-2 shadow-[0_2px_8px_rgba(3,12,25,0.24)] backdrop-blur-md transition-[left] duration-500 ease-[cubic-bezier(.2,.8,.2,1)] focus-visible:outline-2 focus-visible:outline-offset-2",
          isLight
            ? "focus-visible:outline-navy bg-white"
            : "bg-white/90 focus-visible:outline-white",
        )}
        style={{
          left: isLogin ? "4px" : "calc(100% - 44px)",
        }}
      >
        <Image
          src="/images/mainlogo.svg"
          alt=""
          aria-hidden="true"
          width={28}
          height={28}
          className="h-7 w-7 object-contain"
        />
      </button>
    </div>
  );
}
