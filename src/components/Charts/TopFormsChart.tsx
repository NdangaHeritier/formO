"use client";

import type { AnalyticsSeries } from "@/lib/analytics-series";

export default function TopFormsChart({ forms }: { forms: AnalyticsSeries["topForms"] }) {
  if (forms.length === 0) {
    return (
      <p className="py-16 text-center text-sm text-zinc-500 dark:text-zinc-400">
        Not enough data yet.
      </p>
    );
  }

  const max = Math.max(...forms.map((form) => form.submissions));

  return (
    <ul className="grid grid-cols-1 gap-4">
      {forms.map((form, index) => (
        <li key={form.id} className="grid grid-cols-1 gap-1.5">
          <div className="flex items-baseline justify-between gap-3">
            <span className="min-w-0 truncate text-xs font-semibold text-zinc-800 dark:text-zinc-200">
              {form.title}
            </span>
            <span className="shrink-0 text-xs font-semibold tabular-nums text-zinc-900 dark:text-zinc-100">
              {form.submissions}
            </span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-900">
            <div
              className={`h-full rounded-full ${index === 0 ? "bg-zinc-900 dark:bg-zinc-100" : "bg-zinc-400 dark:bg-zinc-600"}`}
              style={{ width: `${(form.submissions / max) * 100}%` }}
              role="img"
              aria-label={`${form.title}: ${form.submissions} submissions`}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}
