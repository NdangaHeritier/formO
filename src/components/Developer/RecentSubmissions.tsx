"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Icon } from "@/components/Global/Icon";
import { useToast } from "@/components/Global/Toast";
import { relativeTime } from "@/lib/format";

type Submission = {
  id: string;
  status: string;
  createdAt: string;
  formTitle: string;
  projectSlug: string;
  projectName: string;
};

const statusClasses: Record<string, string> = {
  sent: "bg-green-600/15 text-green-600 dark:text-green-400",
  failed: "bg-red-600/15 text-red-600 dark:text-red-400",
  pending: "bg-yellow-600/15 text-yellow-600 dark:text-yellow-400",
  spam: "bg-zinc-500/15 text-zinc-500 dark:text-zinc-400",
};

export default function RecentSubmissions() {
  const toast = useToast();
  const [items, setItems] = useState<Submission[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/developer/overview")
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error("overview"))))
      .then((data: { recentSubmissions?: Submission[] }) => setItems(data.recentSubmissions ?? []))
      .catch(() => toast.error("Could not load recent submissions."))
      .finally(() => setLoading(false));
  }, [toast]);

  return (
    <section className="flex h-full min-w-0 flex-col gap-4 rounded-3xl border border-zinc-100 bg-white p-5 dark:border-zinc-900 dark:bg-zinc-950 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="grid grid-cols-1 gap-0.5">
          <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">Recent submissions</h2>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">The five newest forms submissions in your workspace.</p>
        </div>
        <Link
          href="/developer/forms"
          className="inline-flex items-center gap-1 text-sm font-medium text-zinc-600 underline dark:text-zinc-300"
        >
          All forms <Icon name="ArrowUpRight" size={14} />
        </Link>
      </div>

      {loading ? (
        <p className="text-sm text-zinc-500 dark:text-zinc-400">Loading submissions…</p>
      ) : items.length === 0 ? (
        <p className="text-sm text-zinc-500 dark:text-zinc-400">
          No submissions yet. Share a form endpoint to start collecting.
        </p>
      ) : (
        <ul className="grid grid-cols-1 gap-2">
          {items.map((submission) => (
            <li key={submission.id}>
              <Link
                href={`/developer/projects/${submission.projectSlug}`}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-zinc-50 p-3 hover:bg-zinc-100 dark:bg-zinc-900/40 dark:hover:bg-zinc-900"
              >
                <span className="grid min-w-0 grid-cols-1 gap-0.5">
                  <span className="truncate text-sm font-medium text-zinc-800 dark:text-zinc-200">
                    {submission.formTitle}
                  </span>
                  <span className="text-xs text-zinc-500 dark:text-zinc-400">
                    {submission.projectName} · {relativeTime(submission.createdAt)}
                  </span>
                </span>
                <span
                  className={`rounded-full px-2 py-0.5 text-xs font-medium ${statusClasses[submission.status] ?? statusClasses.pending}`}
                >
                  {submission.status}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
