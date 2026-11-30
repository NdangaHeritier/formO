import type { MessageSchedule } from "@/generated/prisma/client";
import { HttpError } from "@/server/auth/authorization";
import { dedupeKey, isValidTimezone, localDateKey } from "@/lib/newsletter";
import { nextLocalOccurrence } from "@/lib/schedule-time";
import { prisma } from "@/lib/prisma";
import { enqueueMessage } from "./message-enqueue.service";

/**
 * Workspace-recurring newsletters. Schedules materialise into ordinary
 * OutboundMessage rows so the single delivery worker sends them — there is no
 * separate queue or scheduler-specific transport.
 */

export type ScheduleInput = {
  name: string;
  timezone: string;
  hour: number;
  minute: number;
  templateId?: string | null;
  subject: string;
  htmlBody: string;
  textBody?: string | null;
  listIds: string[];
  enabled?: boolean;
};

function validate(input: ScheduleInput): void {
  if (!input.name?.trim()) throw new HttpError(400, "Schedule name is required");
  if (!input.subject?.trim()) throw new HttpError(400, "Subject is required");
  if (!input.htmlBody?.trim()) throw new HttpError(400, "HTML body is required");
  if (!isValidTimezone(input.timezone)) throw new HttpError(400, "Enter a valid IANA timezone");
  if (!Number.isInteger(input.hour) || input.hour < 0 || input.hour > 23) {
    throw new HttpError(400, "Hour must be between 0 and 23");
  }
  if (!Number.isInteger(input.minute) || input.minute < 0 || input.minute > 59) {
    throw new HttpError(400, "Minute must be between 0 and 59");
  }
}

/** Rejects list/template ids that do not belong to the caller's workspace. */
async function assertOwnership(
  organizationId: string,
  listIds: string[],
  templateId: string | null | undefined
): Promise<void> {
  const uniqueLists = [...new Set(listIds)];
  if (uniqueLists.length) {
    const owned = await prisma.contactList.count({
      where: { id: { in: uniqueLists }, organizationId },
    });
    if (owned !== uniqueLists.length) {
      throw new HttpError(400, "One or more selected lists do not belong to this workspace");
    }
  }
  if (templateId) {
    const owned = await prisma.emailTemplate.count({ where: { id: templateId, organizationId } });
    if (owned !== 1) throw new HttpError(400, "The selected template does not belong to this workspace");
  }
}

function toData(input: ScheduleInput, nextRunAt: Date | null) {
  return {
    name: input.name.trim().slice(0, 200),
    timezone: input.timezone,
    hour: input.hour,
    minute: input.minute,
    templateId: input.templateId ?? null,
    subject: input.subject.trim().slice(0, 200),
    htmlBody: input.htmlBody,
    textBody: input.textBody?.trim() ? input.textBody.trim() : null,
    listIds: [...new Set(input.listIds)],
    enabled: input.enabled ?? true,
    nextRunAt,
  };
}

export async function listSchedules(organizationId: string): Promise<MessageSchedule[]> {
  return prisma.messageSchedule.findMany({
    where: { organizationId },
    orderBy: { createdAt: "desc" },
  });
}

async function findOwned(organizationId: string, id: string): Promise<MessageSchedule> {
  const schedule = await prisma.messageSchedule.findFirst({ where: { id, organizationId } });
  if (!schedule) throw new HttpError(404, "Schedule not found");
  return schedule;
}

export async function createSchedule(
  organizationId: string,
  input: ScheduleInput
): Promise<MessageSchedule> {
  validate(input);
  await assertOwnership(organizationId, input.listIds, input.templateId);
  const nextRunAt = nextLocalOccurrence(new Date(), input.timezone, input.hour, input.minute);
  return prisma.messageSchedule.create({
    data: { organizationId, ...toData(input, nextRunAt) },
  });
}

export async function updateSchedule(
  organizationId: string,
  id: string,
  input: Partial<ScheduleInput>
): Promise<MessageSchedule> {
  const existing = await findOwned(organizationId, id);
  const merged: ScheduleInput = {
    name: input.name ?? existing.name,
    timezone: input.timezone ?? existing.timezone,
    hour: input.hour ?? existing.hour,
    minute: input.minute ?? existing.minute,
    templateId:
      input.templateId !== undefined ? input.templateId : (existing.templateId ?? null),
    subject: input.subject ?? existing.subject,
    htmlBody: input.htmlBody ?? existing.htmlBody,
    textBody: input.textBody !== undefined ? input.textBody : (existing.textBody ?? null),
    listIds: input.listIds ?? existing.listIds,
    enabled: input.enabled ?? existing.enabled,
  };
  validate(merged);
  await assertOwnership(organizationId, merged.listIds, merged.templateId);

  const timingChanged =
    merged.timezone !== existing.timezone ||
    merged.hour !== existing.hour ||
    merged.minute !== existing.minute;
  const nextRunAt = timingChanged
    ? nextLocalOccurrence(new Date(), merged.timezone, merged.hour, merged.minute)
    : existing.nextRunAt;

  return prisma.messageSchedule.update({
    where: { id: existing.id },
    data: toData(merged, nextRunAt),
  });
}

export async function deleteSchedule(organizationId: string, id: string): Promise<void> {
  await findOwned(organizationId, id);
  await prisma.messageSchedule.delete({ where: { id } });
}

export async function setScheduleEnabled(
  organizationId: string,
  id: string,
  enabled: boolean
): Promise<MessageSchedule> {
  await findOwned(organizationId, id);
  return prisma.messageSchedule.update({
    where: { id },
    data: {
      enabled,
      ...(enabled
        ? {
            nextRunAt: new Date(),
          }
        : {}),
    },
  });
}

type RunSummary = { ran: number; enqueued: number; skipped: number; failed: number };

/** Materialise every due schedule into the shared delivery queue. */
export async function runMessageSchedules(now: Date = new Date()): Promise<RunSummary> {
  const result: RunSummary = { ran: 0, enqueued: 0, skipped: 0, failed: 0 };
  const schedules = await prisma.messageSchedule.findMany({
    where: { enabled: true, OR: [{ nextRunAt: { lte: now } }, { nextRunAt: null }] },
  });

  for (const schedule of schedules) {
    result.ran += 1;
    try {
      const uniqueLists = [...new Set(schedule.listIds)];
      const contacts = uniqueLists.length
        ? await prisma.contact.findMany({
            where: {
              organizationId: schedule.organizationId,
              isActive: true,
              lists: { some: { listId: { in: uniqueLists } } },
            },
            select: { id: true, email: true },
          })
        : [];
      if (contacts.length === 0) {
        result.skipped += 1;
        continue;
      }

      const localDate = localDateKey(now, schedule.timezone);
      if (!localDate) {
        result.skipped += 1;
        continue;
      }
      const outcome = await enqueueMessage({
        kind: "workspace",
        organizationId: schedule.organizationId,
        dedupeKey: dedupeKey("schedule", schedule.id, localDate),
        localDate,
        name: schedule.name,
        subject: schedule.subject,
        htmlBody: schedule.htmlBody,
        textBody: schedule.textBody,
        recipients: contacts.map((contact) => ({ email: contact.email, contactId: contact.id })),
      });
      if (outcome.status === "created") {
        result.enqueued += 1;
      } else {
        result.skipped += 1;
      }
    } catch (error) {
      console.warn(`[schedules] enqueue failed for ${schedule.id}:`, error);
      result.failed += 1;
    }

    // Always advance nextRunAt, even on failure, so a single bad schedule
    // cannot wedge the external cron on every subsequent tick.
    try {
      const nextRunAt = nextLocalOccurrence(
        now,
        schedule.timezone,
        schedule.hour,
        schedule.minute
      );
      await prisma.messageSchedule.update({
        where: { id: schedule.id },
        data: {
          lastRunAt: now,
          nextRunAt,
          ...(nextRunAt ? {} : { enabled: false }),
        },
      });
    } catch (error) {
      console.warn(`[schedules] failed to advance ${schedule.id}:`, error);
      result.failed += 1;
    }
  }

  return result;
}
