"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, useRef } from "react";
import {
  ArrowUpRight,
  Bell,
  BookOpen,
  ChevronRight,
  LayoutDashboard,
  Loader2,
  LifeBuoy,
  LogOut,
  Menu,
  MessageSquare,
  Settings2,
  Sparkles,
  Ticket,
  X,
} from "lucide-react";
import { ThemeToggle } from "./theme-toggle";
import { useAuthStore } from "../lib/store";
export function Navigation(): React.ReactElement {
  const { user, ready, restore, logout } = useAuthStore();
  const pathname = usePathname();
  const menuButton = useRef<HTMLButtonElement>(null);
  const sidebar = useRef<HTMLElement>(null);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");
  const [signingOut, setSigningOut] = useState(false);
  useEffect(() => {
    void restore();
    const expire = (): void => {
      useAuthStore.setState({ user: null });
    };
    window.addEventListener("session-expired", expire);
    return () => {
      window.removeEventListener("session-expired", expire);
    };
  }, [restore]);
  useEffect(() => {
    setOpen(false);
  }, [pathname]);
  useEffect(() => {
    if (!open) {
      return;
    }
    const main = document.getElementById("main-content");
    if (main) {
      main.inert = true;
    }
    sidebar.current
      ?.querySelector<HTMLButtonElement>('button[aria-label="Close navigation"]')
      ?.focus();
    const close = (e: KeyboardEvent): void => {
      if (e.key === "Escape") {
        setOpen(false);
        menuButton.current?.focus();
      }
      if (e.key === "Tab") {
        const focusable = sidebar.current?.querySelectorAll<HTMLElement>(
          "a[href], button:not([disabled])",
        );
        const first = focusable?.[0];
        const last = focusable?.[focusable.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last?.focus();
        }
        if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first?.focus();
        }
      }
    };
    const resize = (): void => {
      if (window.innerWidth >= 1024) {
        setOpen(false);
      }
    };
    window.addEventListener("keydown", close);
    window.addEventListener("resize", resize);
    return () => {
      window.removeEventListener("keydown", close);
      window.removeEventListener("resize", resize);
      if (main) {
        main.inert = false;
      }
    };
  }, [open]);
  const admin = user && ["ADMIN", "SUPER_ADMIN"].includes(user.role);
  const links = [
    { href: "/", label: "Overview", icon: LayoutDashboard },
    { href: "/chat", label: "Support chat", icon: MessageSquare },
    { href: "/tickets", label: "Support tickets", icon: Ticket },
    ...(admin ? [{ href: "/knowledge", label: "Knowledge base", icon: BookOpen }] : []),
    ...(user ? [{ href: "/notifications", label: "Notifications", icon: Bell }] : []),
    ...(admin ? [{ href: "/settings", label: "Workspace settings", icon: Settings2 }] : []),
  ];
  const pageTitles: Record<string, string> = {
    "/": "Overview",
    "/chat": "Support chat",
    "/tickets": "Support tickets",
    "/knowledge": "Knowledge base",
    "/notifications": "Notifications",
    "/settings": "Workspace settings",
    "/login": "Welcome back",
    "/reset-password": "Account recovery",
  };
  const current = pageTitles[pathname] ?? "Workspace";
  async function signOut(): Promise<void> {
    setSigningOut(true);
    setError("");
    try {
      await logout();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to sign out");
    } finally {
      setSigningOut(false);
    }
  }
  return (
    <>
      <a
        href="#main-content"
        className="sr-only z-[100] rounded bg-teal-700 p-3 text-white focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
      >
        Skip to content
      </a>
      {open && (
        <button
          aria-label="Close navigation overlay"
          className="fixed inset-0 z-40 bg-slate-950/30 backdrop-blur-sm lg:hidden"
          onClick={() => {
            setOpen(false);
          }}
        />
      )}
      <aside
        ref={sidebar}
        id="app-navigation"
        aria-label="Main navigation"
        className={`fixed inset-y-0 left-0 z-50 flex w-64 flex-col border-r border-slate-200 bg-white transition-transform lg:visible lg:translate-x-0 dark:border-slate-700 dark:bg-slate-900 ${open ? "visible translate-x-0" : "invisible -translate-x-full"}`}
      >
        <div className="flex h-20 items-center justify-between px-6">
          <Link
            href="/"
            onClick={() => {
              setOpen(false);
            }}
            className="flex items-center gap-3"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-700 text-white">
              <Sparkles size={19} />
            </span>
            <span className="text-xl font-bold tracking-tight">
              nexus<span className="text-teal-700 dark:text-teal-300">ai</span>
              <span className="mt-0.5 block text-[10px] font-medium uppercase tracking-[.2em] text-slate-500 dark:text-slate-400">
                Customer support
              </span>
            </span>
          </Link>
          <button
            className="btn-ghost px-1 lg:hidden"
            aria-label="Close navigation"
            onClick={() => {
              setOpen(false);
            }}
          >
            <X size={20} />
          </button>
        </div>
        <div className="mx-4 mb-6 flex items-center gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-800">
          <span className="flex h-8 w-8 items-center justify-center rounded-md border bg-white text-xs font-bold text-teal-700 dark:bg-slate-900 dark:text-teal-300">
            {user?.firstName.slice(0, 1) ?? "N"}
          </span>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold">
              {user ? `${user.firstName}'s workspace` : "Your support workspace"}
            </p>
            <p className="text-xs capitalize text-slate-500 dark:text-slate-400">
              {!ready
                ? "Loading workspace…"
                : (user?.role.toLowerCase().replaceAll("_", " ") ?? "Let's get started")}
            </p>
          </div>
        </div>
        <p className="eyebrow mb-3 px-6">Workspace</p>
        <nav className="flex-1 space-y-1 overflow-y-auto px-3">
          {links.map(({ href, label, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              onClick={() => {
                setOpen(false);
              }}
              aria-current={pathname === href ? "page" : undefined}
              className={`flex items-center gap-3 rounded-lg px-3 py-3 text-[13px] font-medium ${pathname === href ? "bg-teal-50 text-teal-800 dark:bg-teal-950 dark:text-teal-300" : "text-slate-500 hover:bg-slate-50 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-50"}`}
            >
              <Icon size={18} />
              {label}
              {pathname === href && (
                <span className="ml-auto h-1.5 w-1.5 rounded-full bg-teal-600" />
              )}
            </Link>
          ))}
        </nav>
        <div className="m-4 rounded-xl bg-slate-50 p-4 dark:bg-slate-800">
          <LifeBuoy size={21} className="mb-3 text-slate-500 dark:text-slate-400" />
          <p className="text-sm font-semibold">A little help goes a long way.</p>
          <p className="mb-3 mt-1 text-xs leading-5 text-slate-500 dark:text-slate-400">
            Find an answer or connect with your support team.
          </p>
          <Link
            href="/chat"
            className="flex items-center gap-2 text-xs font-semibold text-teal-700 dark:text-teal-300"
            onClick={() => {
              setOpen(false);
            }}
          >
            Start a conversation <ArrowUpRight size={14} />
          </Link>
        </div>
        <div className="border-t border-slate-100 p-4 dark:border-slate-800">
          {!ready ? (
            <div
              role="status"
              className="flex h-10 items-center gap-3 text-xs text-slate-500 dark:text-slate-400"
            >
              <Loader2 size={16} className="animate-spin" aria-hidden="true" />
              Restoring your session…
            </div>
          ) : user ? (
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-amber-100 text-xs font-semibold text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                {user.firstName[0]}
                {user.lastName[0]}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-semibold">
                  {user.firstName} {user.lastName}
                </p>
                <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                  {user.email}
                </p>
              </div>
              <button
                aria-label={`Sign out (${user.firstName})`}
                title="Sign out"
                disabled={signingOut}
                onClick={() => {
                  void signOut();
                }}
                className="btn-ghost px-2"
              >
                <LogOut size={16} />
              </button>
            </div>
          ) : (
            <Link href="/login" className="btn-primary w-full">
              Sign in to your workspace
            </Link>
          )}
          {error && (
            <p role="alert" className="mt-2 text-xs text-red-600 dark:text-red-300">
              {error}
            </p>
          )}
        </div>
      </aside>
      <header className="sticky top-0 z-30 flex h-[72px] items-center justify-between gap-3 border-b border-slate-200/80 bg-white/95 px-4 backdrop-blur-md sm:px-8 lg:ml-64 dark:border-slate-700/80 dark:bg-slate-900/95">
        <div className="flex min-w-0 items-center gap-3">
          <button
            ref={menuButton}
            aria-label="Open navigation"
            aria-expanded={open}
            aria-controls="app-navigation"
            className="btn-ghost px-2 lg:hidden"
            onClick={() => {
              setOpen(true);
            }}
          >
            <Menu size={21} />
          </button>
          <span className="hidden text-sm text-slate-500 sm:inline dark:text-slate-400">
            Workspace
          </span>
          <ChevronRight size={14} className="hidden text-slate-300 sm:block" />
          <span className="truncate text-sm font-medium">{current}</span>
        </div>
        <div className="flex items-center gap-3">
          <ThemeToggle />
          {user && (
            <Link href="/notifications" className="btn-ghost px-2" aria-label="View notifications">
              <Bell size={19} />
            </Link>
          )}
          <span className="hidden h-5 w-px bg-slate-200 sm:block dark:bg-slate-700" />
          <span className="hidden text-xs text-slate-500 sm:block dark:text-slate-400">
            Thoughtful support. Powered by AI.
          </span>
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-teal-50 text-xs font-bold text-teal-700 dark:bg-teal-950 dark:text-teal-300">
            {user?.firstName[0] ?? "N"}
          </span>
        </div>
      </header>
    </>
  );
}
