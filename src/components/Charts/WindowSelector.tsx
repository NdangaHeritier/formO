import type { AnalyticsWindow } from "@/server/services/analytics-trend.service";

const OPTIONS: AnalyticsWindow[] = [7, 30, 90];

export default function WindowSelector({
  value,
  onChange,
}: {
  value: AnalyticsWindow;
  onChange: (days: AnalyticsWindow) => void;
}) {
  return (
    <div
      role="group"
      aria-label="Analytics time window"
      className="inline-flex rounded-full border border-zinc-200 bg-zinc-50 p-1 dark:border-zinc-800 dark:bg-zinc-900"
    >
      {OPTIONS.map((days) => (
        <button
          key={days}
          type="button"
          aria-pressed={value === days}
          onClick={() => onChange(days)}
          className={`min-w-12 rounded-full px-3 py-1.5 text-xs font-semibold outline-none focus-visible:ring-2 focus-visible:ring-zinc-900 dark:focus-visible:ring-zinc-100 ${
            value === days
              ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-950"
              : "text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
          }`}
        >
          {days}d
        </button>
      ))}
    </div>
  );
}
