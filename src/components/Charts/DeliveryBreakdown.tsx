"use client";

import type { AnalyticsSeries } from "@/lib/analytics-series";

type Segment = {
  key: keyof AnalyticsSeries["outcomes"];
  label: string;
  className: string;
};

const SEGMENTS: Segment[] = [
  { key: "sent", label: "Delivered", className: "bg-zinc-800 dark:bg-zinc-200" },
  { key: "pending", label: "Pending", className: "bg-zinc-400 dark:bg-zinc-500" },
  { key: "failed", label: "Failed", className: "bg-amber-600 dark:bg-amber-400" },
  { key: "spam", label: "Spam", className: "bg-zinc-300 dark:bg-zinc-700" },
];

export default function DeliveryBreakdown({ outcomes }: { outcomes: AnalyticsSeries["outcomes"] }) {
  const total = SEGMENTS.reduce((sum, segment) => sum + outcomes[segment.key], 0);

  if (total === 0) {
    return (
      <p className="py-16 text-center text-sm text-zinc-500 dark:text-zinc-400">
        Not enough data yet.
      </p>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-6">
      <div
        className="flex h-3 w-full overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-900"
        role="img"
        aria-label={`Delivered ${outcomes.sent}, pending ${outcomes.pending}, failed ${outcomes.failed}, spam ${outcomes.spam}`}
      >
        {SEGMENTS.map((segment) => {
          const value = outcomes[segment.key];
          if (value === 0) return null;
          return (
            <div
              key={segment.key}
              className={`${segment.className} chart-segment h-full`}
              style={{ width: `${(value / total) * 100}%` }}
              title={`${segment.label}: ${value}`}
            />
          );
        })}
      </div>
      <ul className="grid grid-cols-2 gap-x-4 gap-y-3">
        {SEGMENTS.map((segment) => (
          <li key={segment.key} className="flex items-center justify-between gap-2 text-xs">
            <span className="flex min-w-0 items-center gap-2 text-zinc-600 dark:text-zinc-400">
              <span className={`h-2 w-2 shrink-0 rounded-full ${segment.className}`} aria-hidden="true" />
              <span className="truncate">{segment.label}</span>
            </span>
            <span className="font-semibold tabular-nums text-zinc-900 dark:text-zinc-100">
              {outcomes[segment.key]}
            </span>
          </li>
        ))}
      </ul>
      <p className="text-xs text-zinc-500 dark:text-zinc-400">
        {Math.round((outcomes.sent / total) * 100)}% of submissions delivered
      </p>
    </div>
  );
}
