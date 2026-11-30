import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requirePlatformAdmin } from "@/server/auth/platform-admin";

export const dynamic = "force-dynamic";

type Stat = { label: string; value: number; hint?: string };

export default async function AdminOverviewPage() {
  const { user } = await requirePlatformAdmin();

  const [users, subscribers, suppressed, issues, scheduledIssues, schedules, deliveryRows] =
    await Promise.all([
      prisma.user.count(),
      prisma.user.count({ where: { newsletterSubscribed: true } }),
      prisma.suppression.count(),
      prisma.newsletterIssue.count(),
      prisma.newsletterIssue.count({ where: { status: "scheduled" } }),
      prisma.messageSchedule.count(),
      // Keep the time window in SQL so the server component stays pure.
      prisma.$queryRaw<Array<{ status: string; count: bigint }>>`
        SELECT status::text AS status, COUNT(*)::bigint AS count
        FROM email_deliveries
        WHERE created_at >= now() - interval '24 hours'
        GROUP BY status
      `,
    ]);

  const sent = deliveryRows.reduce(
    (sum, row) => sum + (row.status === "sent" ? Number(row.count) : 0),
    0
  );
  const failed = deliveryRows.reduce(
    (sum, row) =>
      sum + (row.status === "failed" || row.status === "dead_letter" ? Number(row.count) : 0),
    0
  );

  const stats: Stat[] = [
    { label: "Accounts", value: users },
    { label: "Opted-in subscribers", value: subscribers, hint: "Newsletter + digest audience" },
    { label: "Suppressed addresses", value: suppressed },
    { label: "Newsletter issues", value: issues, hint: `${scheduledIssues} scheduled` },
    { label: "Workspace schedules", value: schedules },
    { label: "Emails sent (24h)", value: sent },
    { label: "Failed (24h)", value: failed },
  ];

  return (
    <section className="mx-auto grid w-full min-w-0 max-w-6xl grid-cols-1 gap-5">
      <div className="grid grid-cols-1 gap-1">
        <h1 className="text-xl font-bold text-zinc-900 dark:text-zinc-100">Platform overview</h1>
        <p className="text-sm text-zinc-500 dark:text-zinc-400">
          Signed in as {user.email}. This area is separate from the developer and
          non-developer workspaces.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {stats.map((stat) => (
          <div
            key={stat.label}
            className="rounded-2xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900/60"
          >
            <p className="text-xs font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
              {stat.label}
            </p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-zinc-900 dark:text-zinc-100">
              {stat.value}
            </p>
            {stat.hint ? (
              <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">{stat.hint}</p>
            ) : null}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Link
          href="/admin/newsletter"
          className="group rounded-2xl border border-amber-300 bg-amber-50 p-5 outline-none transition hover:border-amber-400 focus-visible:ring-2 focus-visible:ring-amber-500 dark:border-amber-500/30 dark:bg-amber-500/10"
        >
          <h2 className="font-semibold text-zinc-900 dark:text-zinc-100">Newsletter composer</h2>
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
            Write an issue, choose an audience and schedule it for every subscriber&apos;s local
            9:00 AM.
          </p>
          <span className="mt-3 inline-block text-sm font-semibold text-amber-700 group-hover:underline dark:text-amber-300">
            Open composer →
          </span>
        </Link>
        <div className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900/60">
          <h2 className="font-semibold text-zinc-900 dark:text-zinc-100">Delivery pipeline</h2>
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
            Platform newsletters, digests and workspace broadcasts all enqueue into the same
            queue and are sent by the single delivery worker.
          </p>
          <p className="mt-3 text-xs text-zinc-500 dark:text-zinc-400">
            External cron calls <code>/api/cron/digest</code> to enqueue and{" "}
            <code>/api/cron/deliver</code> to send.
          </p>
        </div>
      </div>
    </section>
  );
}
