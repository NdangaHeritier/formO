"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon } from "@/components/Global/Icon";
import Tooltip from "@/components/Global/Tooltip";

const NAV = [
  { href: "/admin", label: "Overview", icon: "LayoutDashboard" },
  { href: "/admin/newsletter", label: "Newsletter", icon: "Mail" },
] as const;

/**
 * Platform-admin shell. Deliberately independent of DeveloperShell and
 * NonDevShell: it has its own route tree, navigation and amber accent so an
 * admin session is never mistaken for either audience workspace.
 */
export default function AdminShell({ email, children }: { email: string; children: React.ReactNode }) {
  const pathname = usePathname();

  return (
    <div className="flex min-h-dvh w-full min-w-0 flex-col bg-zinc-50 text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100">
      <header className="border-b border-zinc-200 bg-white/80 dark:border-zinc-800 dark:bg-zinc-900/70">
        <div className="mx-auto flex w-full min-w-0 max-w-6xl flex-wrap items-center gap-x-3 gap-y-1 px-3 py-3 sm:px-6">
          <Link
            href="/admin"
            className="flex items-center gap-2 rounded-md outline-none focus-visible:ring-2 focus-visible:ring-amber-500"
          >
            <span
              aria-hidden="true"
              className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-500 text-zinc-950"
            >
              <Icon name="ShieldCheck" size={18} strokeWidth={2.2} />
            </span>
            <span className="text-sm font-bold tracking-tight">FormO admin</span>
          </Link>
          <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide text-amber-800 dark:bg-amber-500/15 dark:text-amber-300">
            Platform
          </span>
          <span className="hidden min-w-0 max-w-56 truncate text-xs text-zinc-500 sm:block dark:text-zinc-400">
            {email}
          </span>
          <Link
            href="/"
            className="ml-auto rounded-md text-xs font-semibold text-zinc-600 outline-none hover:text-zinc-900 focus-visible:ring-2 focus-visible:ring-amber-500 dark:text-zinc-400 dark:hover:text-zinc-100"
          >
            Back to site
          </Link>
        </div>
      </header>

      <div className="flex min-h-0 flex-1">
        <nav
          aria-label="Admin navigation"
          className="hidden w-20 shrink-0 flex-col items-center gap-3 border-r border-zinc-200 bg-white p-3 md:flex dark:border-zinc-800 dark:bg-zinc-950"
        >
          {NAV.map((item) => {
            const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Tooltip key={item.href} label={item.label} placement="right">
                <Link
                  href={item.href}
                  aria-label={item.label}
                  aria-current={active ? "page" : undefined}
                  className={`flex h-11 w-11 items-center justify-center rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-amber-500 ${
                    active
                      ? "bg-amber-500 text-zinc-950"
                      : "text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-900 dark:hover:text-zinc-100"
                  }`}
                >
                  <Icon name={item.icon} size={20} strokeWidth={active ? 2.4 : 2} />
                </Link>
              </Tooltip>
            );
          })}
        </nav>

        <main className="min-h-0 min-w-0 flex-1 overflow-y-auto">
          <div className="mx-auto w-full min-w-0 max-w-6xl px-3 py-6 pb-28 sm:px-6 sm:py-8 md:pb-8">{children}</div>
        </main>
      </div>

      <nav
        aria-label="Admin navigation"
        className="fixed bottom-3 left-1/2 z-40 flex w-[calc(100%-1.5rem)] max-w-md -translate-x-1/2 items-stretch justify-between gap-1 rounded-3xl border border-zinc-200 bg-white/95 p-2 shadow-xl backdrop-blur-md md:hidden dark:border-zinc-800 dark:bg-zinc-950/95"
      >
        {NAV.map((item) => {
          const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-label={item.label}
              aria-current={active ? "page" : undefined}
              className={`group flex min-w-0 flex-1 flex-col items-center gap-1 rounded-2xl px-1 py-2.5 text-[11px] font-semibold ${
                active
                  ? "scale-[1.03] bg-amber-500 text-zinc-950 shadow-md"
                  : "text-zinc-500 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-900"
              }`}
            >
              <Icon name={item.icon} size={20} strokeWidth={active ? 2.4 : 2} />
              <span className="w-full truncate text-center">{item.label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
