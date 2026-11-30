import { buildAnalyticsSeries, type AnalyticsSeries, type SubmissionRow } from "@/lib/analytics-series";
import { prisma } from "@/lib/prisma";

export type AnalyticsWindow = 7 | 30 | 90;

export function isAnalyticsWindow(value: unknown): value is AnalyticsWindow {
  return value === 7 || value === 30 || value === 90;
}

function windowStart(days: number, now: Date): Date {
  const start = new Date(now);
  start.setUTCDate(start.getUTCDate() - (days - 1));
  start.setUTCHours(0, 0, 0, 0);
  return start;
}

async function loadSubmissions(
  where: Record<string, unknown>,
  days: number,
  now: Date
): Promise<SubmissionRow[]> {
  return prisma.formSubmission.findMany({
    where: { ...where, createdAt: { gte: windowStart(days, now) } },
    select: {
      createdAt: true,
      status: true,
      formId: true,
      form: { select: { title: true } },
    },
    orderBy: { createdAt: "asc" },
  }) as Promise<SubmissionRow[]>;
}

export async function getWorkspaceTrend(
  organizationId: string,
  days: AnalyticsWindow,
  now: Date = new Date()
): Promise<AnalyticsSeries> {
  const rows = await loadSubmissions(
    { form: { project: { organizationId } } },
    days,
    now
  );
  return buildAnalyticsSeries(
    rows.map((row) => ({ ...row, formTitle: (row as { form?: { title?: string } }).form?.title })),
    days,
    now
  );
}

export async function getProjectTrend(
  projectId: string,
  days: AnalyticsWindow,
  now: Date = new Date()
): Promise<AnalyticsSeries> {
  const rows = await loadSubmissions({ form: { projectId } }, days, now);
  return buildAnalyticsSeries(
    rows.map((row) => ({ ...row, formTitle: (row as { form?: { title?: string } }).form?.title })),
    days,
    now
  );
}
