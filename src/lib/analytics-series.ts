/**
 * Pure aggregation for analytics charts. No DB or server imports so the shape
 * of the data a chart receives can be tested independently.
 */

export type SubmissionStatus = "pending" | "sent" | "failed" | "spam";

export type SubmissionRow = {
  createdAt: Date | string;
  status: string;
  formId?: string | null;
  formTitle?: string | null;
};

export type DailyPoint = {
  date: string;
  submissions: number;
  sent: number;
  failed: number;
  pending: number;
  spam: number;
};

export type AnalyticsSeries = {
  daily: DailyPoint[];
  outcomes: { sent: number; failed: number; pending: number; spam: number };
  topForms: Array<{ id: string; title: string; submissions: number }>;
};

const STATUS_KEYS = ["sent", "failed", "pending", "spam"] as const;

/** UTC calendar day key, stable for chart buckets regardless of host timezone. */
export function dayKey(value: Date | string): string {
  const date = value instanceof Date ? value : new Date(value);
  return date.toISOString().slice(0, 10);
}

function shiftUtcDay(date: Date, days: number): Date {
  const copy = new Date(date);
  copy.setUTCDate(copy.getUTCDate() + days);
  return copy;
}

/**
 * Buckets submissions into a fixed-length UTC day series, so an empty day is
 * still a point on the x-axis rather than a gap in the line.
 */
export function buildAnalyticsSeries(
  rows: SubmissionRow[],
  days: number,
  now: Date = new Date()
): AnalyticsSeries {
  const start = shiftUtcDay(now, -(days - 1));
  const daily: DailyPoint[] = [];
  for (let index = 0; index < days; index += 1) {
    const date = shiftUtcDay(start, index).toISOString().slice(0, 10);
    daily.push({ date, submissions: 0, sent: 0, failed: 0, pending: 0, spam: 0 });
  }
  const byDate = new Map(daily.map((point) => [point.date, point]));
  const forms = new Map<string, { id: string; title: string; submissions: number }>();

  for (const row of rows) {
    const point = byDate.get(dayKey(row.createdAt));
    if (!point) continue;
    point.submissions += 1;
    const status = STATUS_KEYS.includes(row.status as (typeof STATUS_KEYS)[number])
      ? (row.status as (typeof STATUS_KEYS)[number])
      : "pending";
    point[status] += 1;

    if (row.formId) {
      const existing = forms.get(row.formId);
      if (existing) existing.submissions += 1;
      else {
        forms.set(row.formId, {
          id: row.formId,
          title: row.formTitle?.trim() || "Untitled form",
          submissions: 1,
        });
      }
    }
  }

  return {
    daily,
    outcomes: {
      sent: daily.reduce((sum, point) => sum + point.sent, 0),
      failed: daily.reduce((sum, point) => sum + point.failed, 0),
      pending: daily.reduce((sum, point) => sum + point.pending, 0),
      spam: daily.reduce((sum, point) => sum + point.spam, 0),
    },
    topForms: [...forms.values()].sort((a, b) => b.submissions - a.submissions).slice(0, 5),
  };
}
