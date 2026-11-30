import { Prisma, type NewsletterIssue, type NewsletterIssueStatus } from "@/generated/prisma/client";
import { HttpError } from "@/server/auth/authorization";
import {
  dedupeKey,
  isWithinLocalHour,
  localDateKey,
  unsubscribeToken,
} from "@/lib/newsletter";
import { prisma } from "@/lib/prisma";
import { enqueueMessage } from "./message-enqueue.service";

/**
 * Platform newsletter and per-user activity digest.
 *
 * Everything is enqueued through `enqueueMessage`, so these emails travel
 * through the same OutboundMessage + email_deliveries pipeline as form alerts
 * and workspace broadcasts. No second transport or queue is introduced.
 */

const DAY_MS = 24 * 60 * 60 * 1000;
const RETIRE_AFTER_MS = 27 * 60 * 60 * 1000;

export type AudienceFilter = {
  interest?: "developer" | "non_developer";
  role?: string;
};

function appOrigin(): string {
  return (process.env.BETTER_AUTH_URL || "http://localhost:3000").replace(/\/+$/, "");
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function stripCrlf(value: string): string {
  return value.replace(/[\r\n]+/g, " ").trim();
}

/** Signed, one-click unsubscribe footer appended to every system email. */
export function digestUnsubscribeFooter(email: string): {
  html: string;
  text: string;
  url: string;
} {
  const url = `${appOrigin()}/unsubscribe?token=${encodeURIComponent(unsubscribeToken(email))}`;
  return {
    url,
    html: `<div style="margin-top:28px;border-top:1px solid #e4e4e7;padding-top:12px;font-size:12px;color:#71717a;">
      You are receiving this because you opted in to FormO emails.
      <a href="${escapeHtml(url)}" style="color:#52525b;text-decoration:underline;">Unsubscribe</a>
      &middot; You will still receive security and account notifications.
    </div>`,
    text: `You are receiving this because you opted in to FormO emails.\nUnsubscribe: ${url}\nYou will still receive security and account notifications.`,
  };
}

export function renderDigestEmail(input: {
  name: string;
  email: string;
  periodLabel: string;
  submissions: number;
  sent: number;
  failed: number;
  pending: number;
  topForms?: Array<{ title: string; count: number }>;
  dashboardUrl: string;
  unsubscribeHtml: string;
  unsubscribeText: string;
}): { subject: string; html: string; text: string } {
  const safeName = escapeHtml(input.name || "there");
  const rows = [
    ["New submissions", input.submissions],
    ["Emails sent", input.sent],
    ["Emails pending", input.pending],
    ["Emails failed", input.failed],
  ] as const;
  const table = rows
    .map(
      ([label, value]) =>
        `<tr><td style="padding:6px 16px 6px 0;color:#71717a;">${escapeHtml(label)}</td><td style="padding:6px 0;font-weight:600;">${value}</td></tr>`
    )
    .join("");
  const forms = (input.topForms ?? [])
    .slice(0, 5)
    .map(
      (form) =>
        `<li>${escapeHtml(form.title)} &mdash; ${form.count}</li>`
    )
    .join("");
  const dashboard = escapeHtml(input.dashboardUrl);

  return {
    subject: `Your FormO activity (${input.periodLabel})`,
    html: `<div style="font-family:sans-serif;max-width:560px;margin:0 auto;padding:24px;color:#18181b;">
      <h2 style="margin:0 0 8px;">Your FormO activity</h2>
      <p style="color:#71717a;font-size:13px;margin:0 0 16px;">Hi ${safeName}, here is what happened in your workspaces ${escapeHtml(input.periodLabel)}.</p>
      <table style="border-collapse:collapse;font-size:14px;">${table}</table>
      ${forms ? `<h3 style="font-size:14px;margin:20px 0 8px;">Most active forms</h3><ul style="padding-left:20px;font-size:14px;">${forms}</ul>` : ""}
      <p style="margin:24px 0;"><a href="${dashboard}" style="background:#18181b;color:#fff;padding:12px 20px;border-radius:8px;text-decoration:none;display:inline-block;">Open dashboard</a></p>
      ${input.unsubscribeHtml}
    </div>`,
    text: `Hi ${input.name || "there"}, here is what happened in your workspaces ${input.periodLabel}.\n\n${rows.map(([label, value]) => `${label}: ${value}`).join("\n")}\n\nDashboard: ${input.dashboardUrl}\n\n${input.unsubscribeText}`,
  };
}

/** Pure audience predicate over the fields an opted-in user exposes. */
export function matchesAudienceFilter(
  user: { interest: string; role: string },
  filter: AudienceFilter | null | undefined
): boolean {
  if (!filter) return true;
  if (filter.interest && user.interest !== filter.interest) return false;
  if (filter.role && user.role !== filter.role) return false;
  return true;
}

export async function listNewsletterIssues(): Promise<NewsletterIssue[]> {
  return prisma.newsletterIssue.findMany({
    orderBy: { createdAt: "desc" },
    take: 50,
  });
}

export async function createNewsletterIssue(input: {
  subject: string;
  htmlBody: string;
  textBody?: string | null;
  audienceFilter?: AudienceFilter | null;
  publishAt: Date;
  createdById: string;
}): Promise<NewsletterIssue> {
  const subject = stripCrlf(input.subject);
  if (!subject) throw new HttpError(400, "Subject is required");
  if (subject.length > 200) throw new HttpError(400, "Subject must be 200 characters or fewer");
  if (!input.htmlBody.trim()) throw new HttpError(400, "HTML body is required");

  return prisma.newsletterIssue.create({
    data: {
      subject,
      htmlBody: input.htmlBody,
      ...(input.textBody?.trim() ? { textBody: input.textBody.trim() } : {}),
      ...(input.audienceFilter ? { audienceFilter: input.audienceFilter } : {}),
      publishAt: input.publishAt,
      createdById: input.createdById,
      status: "scheduled",
    },
  });
}

export async function updateNewsletterIssue(
  id: string,
  input: Partial<{
    subject: string;
    htmlBody: string;
    textBody: string | null;
    audienceFilter: AudienceFilter | null;
    publishAt: Date;
    status: NewsletterIssueStatus;
  }>
): Promise<NewsletterIssue> {
  const existing = await prisma.newsletterIssue.findUnique({ where: { id }, select: { id: true } });
  if (!existing) throw new HttpError(404, "Newsletter issue not found");

  return prisma.newsletterIssue.update({
    where: { id },
    data: {
      ...(input.subject !== undefined ? { subject: stripCrlf(input.subject).slice(0, 200) } : {}),
      ...(input.htmlBody !== undefined ? { htmlBody: input.htmlBody } : {}),
      ...(input.textBody !== undefined
        ? { textBody: input.textBody?.trim() ? input.textBody.trim() : null }
        : {}),
      ...(input.audienceFilter !== undefined
        ? { audienceFilter: input.audienceFilter ?? Prisma.JsonNull }
        : {}),
      ...(input.publishAt !== undefined ? { publishAt: input.publishAt } : {}),
      ...(input.status !== undefined ? { status: input.status } : {}),
    },
  });
}

export async function deleteNewsletterIssue(id: string): Promise<void> {
  const issue = await prisma.newsletterIssue.findUnique({
    where: { id },
    select: { status: true },
  });
  if (!issue) throw new HttpError(404, "Newsletter issue not found");
  if (issue.status !== "draft" && issue.status !== "canceled") {
    throw new HttpError(409, "Only draft or canceled issues can be deleted");
  }
  await prisma.newsletterIssue.delete({ where: { id } });
}

export async function getAudienceCount(filter: AudienceFilter | null): Promise<number> {
  const users = await prisma.user.findMany({
    where: { newsletterSubscribed: true },
    select: { interest: true, role: true },
  });
  return users.filter((user) => matchesAudienceFilter(user, filter)).length;
}

type DigestSummary = {
  digestCreated: number;
  newsletterCreated: number;
  skipped: number;
  users: number;
};

/**
 * Enqueue due digests and the latest eligible newsletter issue. Safe to call
 * repeatedly: every enqueue is guarded by a per-user/per-local-day dedupe key.
 */
export async function runNewsletterEnqueue(now: Date = new Date()): Promise<DigestSummary> {
  const result: DigestSummary = {
    digestCreated: 0,
    newsletterCreated: 0,
    skipped: 0,
    users: 0,
  };

  // Retire issues older than ~27h so every timezone gets one local 9 AM and
  // only the newest eligible issue is ever sent.
  await prisma.newsletterIssue.updateMany({
    where: { status: "scheduled", publishAt: { lt: new Date(now.getTime() - RETIRE_AFTER_MS) } },
    data: { status: "sent" },
  });

  const [users, suppressionRows] = await Promise.all([
    prisma.user.findMany({
      where: { newsletterSubscribed: true },
      select: { id: true, name: true, email: true, timezone: true, interest: true, role: true },
    }),
    prisma.suppression.findMany({ select: { email: true } }),
  ]);
  const suppressed = new Set(suppressionRows.map((row) => row.email.toLowerCase()));
  const issue = await prisma.newsletterIssue.findFirst({
    where: { status: "scheduled", publishAt: { lte: now } },
    orderBy: { publishAt: "desc" },
  });

  for (const user of users) {
    if (suppressed.has(user.email.toLowerCase())) continue;
    const localDate = localDateKey(now, user.timezone);
    if (!localDate || !isWithinLocalHour(now, user.timezone, 9)) continue;
    result.users += 1;

    try {
      const since = new Date(now.getTime() - DAY_MS);
      const orgs = await prisma.member.findMany({
        where: { userId: user.id },
        select: { organizationId: true },
      });
      const orgIds = orgs.map((org) => org.organizationId);

      const submissions = orgIds.length
        ? await prisma.formSubmission.count({
            where: {
              form: { project: { organizationId: { in: orgIds } } },
              createdAt: { gte: since },
            },
          })
        : 0;
      const grouped = orgIds.length
        ? await prisma.emailDeliveryLog.groupBy({
            by: ["status"],
            where: {
              createdAt: { gte: since },
              submission: { form: { project: { organizationId: { in: orgIds } } } },
            },
            _count: { _all: true },
          })
        : [];
      const counts: Record<string, number> = {};
      for (const row of grouped) counts[row.status] = row._count._all;
      const sent = counts.sent ?? 0;
      const failed = (counts.failed ?? 0) + (counts.dead_letter ?? 0);
      const pending = (counts.pending ?? 0) + (counts.retrying ?? 0) + (counts.processing ?? 0);

      const footer = digestUnsubscribeFooter(user.email);
      const digest = renderDigestEmail({
        name: user.name,
        email: user.email,
        periodLabel: "in the last 24 hours",
        submissions,
        sent,
        failed,
        pending,
        dashboardUrl: `${appOrigin()}/dashboard`,
        unsubscribeHtml: footer.html,
        unsubscribeText: footer.text,
      });
      const digestResult = await enqueueMessage({
        kind: "system",
        recipientUserId: user.id,
        dedupeKey: dedupeKey("digest", user.id, localDate),
        localDate,
        name: "Daily activity digest",
        subject: digest.subject,
        htmlBody: digest.html,
        textBody: digest.text,
        recipients: [{ email: user.email }],
      });
      if (digestResult.status === "created") result.digestCreated += 1;
      else result.skipped += 1;

      if (issue && matchesAudienceFilter(user, issue.audienceFilter as AudienceFilter | null)) {
        const newsletterResult = await enqueueMessage({
          kind: "system",
          recipientUserId: user.id,
          dedupeKey: dedupeKey("newsletter", `${issue.id}:${user.id}`, localDate),
          localDate,
          name: issue.subject,
          subject: issue.subject,
          htmlBody: `${issue.htmlBody}${footer.html}`,
          textBody: `${issue.textBody ?? ""}\n\n${footer.text}`.trim(),
          recipients: [{ email: user.email }],
        });
        if (newsletterResult.status === "created") result.newsletterCreated += 1;
        else result.skipped += 1;
      }
    } catch (error) {
      console.warn(`[newsletter] enqueue failed for user ${user.id}:`, error);
      result.skipped += 1;
    }
  }

  return result;
}
