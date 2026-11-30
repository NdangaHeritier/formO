import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";

/**
 * The one enqueue primitive for all message-rooted email: workspace broadcasts,
 * platform newsletters, activity digests and scheduled newsletters. It writes
 * an OutboundMessage plus its email_deliveries rows — the same queue the single
 * delivery worker consumes. No second transport, table or queue is introduced.
 */

export type EnqueueRecipient = { email: string; contactId?: string | null };

export type EnqueueMessageParams = {
  kind: "workspace" | "system";
  organizationId?: string | null;
  createdById?: string | null;
  recipientUserId?: string | null;
  /** Stable idempotency key; a re-driven cron tick cannot enqueue a duplicate. */
  dedupeKey?: string | null;
  /** User's local calendar date (YYYY-MM-DD) at enqueue time. */
  localDate?: string | null;
  name: string;
  subject: string;
  htmlBody: string;
  textBody?: string | null;
  recipients: EnqueueRecipient[];
};

export type EnqueueResult = {
  status: "created" | "duplicate" | "empty" | "suppressed";
  count: number;
};

function stripCrlf(value: string): string {
  return value.replace(/[\r\n]+/g, " ").trim();
}

/** Case-insensitive, order-preserving email dedupe. */
function normalizeRecipients(recipients: EnqueueRecipient[]): EnqueueRecipient[] {
  const seen = new Set<string>();
  const result: EnqueueRecipient[] = [];
  for (const recipient of recipients) {
    const email = stripCrlf(recipient.email).toLowerCase();
    if (!email || seen.has(email)) continue;
    seen.add(email);
    result.push({ email, contactId: recipient.contactId ?? null });
  }
  return result;
}

export async function enqueueMessage(params: EnqueueMessageParams): Promise<EnqueueResult> {
  const recipients = normalizeRecipients(params.recipients);
  if (recipients.length === 0) return { status: "empty", count: 0 };

  if (params.dedupeKey) {
    const existing = await prisma.outboundMessage.findUnique({
      where: { dedupeKey: params.dedupeKey },
      select: { id: true },
    });
    if (existing) return { status: "duplicate", count: 0 };
  }

  const suppressed = await prisma.suppression.findMany({
    where: { email: { in: recipients.map((recipient) => recipient.email) } },
    select: { email: true },
  });
  const suppressedEmails = new Set(suppressed.map((row) => row.email.toLowerCase()));
  const deliverable = recipients.filter((recipient) => !suppressedEmails.has(recipient.email));
  if (deliverable.length === 0) return { status: "suppressed", count: 0 };

  try {
    await prisma.$transaction(async (tx) => {
      const message = await tx.outboundMessage.create({
        data: {
          kind: params.kind,
          organizationId: params.organizationId ?? null,
          createdById: params.createdById ?? null,
          recipientUserId: params.recipientUserId ?? null,
          dedupeKey: params.dedupeKey ?? null,
          localDate: params.localDate ?? null,
          name: stripCrlf(params.name).slice(0, 200),
          subject: stripCrlf(params.subject).slice(0, 200),
          htmlBody: params.htmlBody,
          textBody: params.textBody ?? null,
          status: "queued",
        },
        select: { id: true, createdAt: true },
      });

      for (const recipient of deliverable) {
        const delivery = await tx.emailDeliveryLog.create({
          data: {
            messageId: message.id,
            contactId: recipient.contactId,
            recipientEmail: recipient.email,
            status: "pending",
            nextRetryAt: new Date(),
          },
          select: { id: true, createdAt: true },
        });
        await tx.emailEvent.create({
          data: {
            deliveryId: delivery.id,
            deliveryCreatedAt: delivery.createdAt,
            eventType: "queued",
          },
        });
      }
    });
  } catch (error) {
    // A concurrent cron tick may have won the unique dedupeKey race.
    if (
      params.dedupeKey &&
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return { status: "duplicate", count: 0 };
    }
    throw error;
  }

  return { status: "created", count: deliverable.length };
}
