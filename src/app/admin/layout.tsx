import Link from "next/link";
import { redirect } from "next/navigation";
import { requirePlatformAdmin } from "@/server/auth/platform-admin";

/** Standalone platform-admin shell: no audience-scoped workspace chrome. */
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const context = await requirePlatformAdmin().catch(() => null);
  if (!context) redirect("/login");

  return (
    <div className="min-h-screen w-full min-w-0 bg-zinc-50 text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100">
      <header className="border-b border-zinc-200 bg-white/80 dark:border-zinc-800 dark:bg-zinc-900/70">
        <div className="mx-auto flex w-full min-w-0 max-w-6xl flex-wrap items-center gap-x-3 gap-y-1 px-3 py-3 sm:px-6">
          <Link
            href="/"
            aria-label="FormO home"
            className="rounded-md text-sm font-bold tracking-tight text-zinc-900 outline-none focus-visible:ring-2 focus-visible:ring-zinc-500 dark:text-zinc-100 dark:focus-visible:ring-zinc-400"
          >
            FormO
          </Link>
          <span aria-hidden="true" className="text-zinc-300 dark:text-zinc-700">
            /
          </span>
          <span className="text-xs font-semibold uppercase tracking-wide text-zinc-600 dark:text-zinc-300">
            Platform admin
          </span>
          <span className="hidden min-w-0 max-w-56 truncate text-xs text-zinc-500 sm:block dark:text-zinc-400">
            {context.user.email}
          </span>
        </div>
      </header>
      <div className="mx-auto w-full min-w-0 max-w-6xl px-3 py-6 sm:px-6 sm:py-8">{children}</div>
    </div>
  );
}
