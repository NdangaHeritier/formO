import { NextRequest, NextResponse } from "next/server";
import { jsonErrorResponse } from "@/server/auth/authorization";
import { requireCronSecret } from "@/server/auth/cron";
import { runNewsletterEnqueue } from "@/server/services/newsletter.service";
import { runMessageSchedules } from "@/server/services/message-schedule.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * Scheduler-agnostic enqueue trigger for the platform newsletter, daily
 * activity digests and workspace-scheduled newsletters.
 *
 * This endpoint only creates rows in outbound_messages / email_deliveries. The
 * existing `/api/cron/deliver` worker still performs the actual SMTP send, so
 * there remains exactly one delivery pipeline. Both routes require the same
 * `CRON_SECRET` bearer token and are safe to call repeatedly: every enqueue is
 * guarded by a per-user/per-day dedupe key.
 */
export async function POST(request: NextRequest) {
  try {
    requireCronSecret(request);
    const newsletter = await runNewsletterEnqueue();
    const schedules = await runMessageSchedules();
    return NextResponse.json({ newsletter, schedules });
  } catch (error) {
    return jsonErrorResponse(error);
  }
}
