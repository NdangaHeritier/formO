import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  jsonErrorResponse,
  requireNonDeveloperWorkspace,
  validationErrorResponse,
} from "@/server/auth/authorization";
import { createSchedule, listSchedules } from "@/server/services/message-schedule.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const scheduleSchema = z.object({
  name: z.string().min(1).max(200),
  timezone: z.string().min(1).max(64),
  hour: z.number().int().min(0).max(23),
  minute: z.number().int().min(0).max(59),
  templateId: z.string().uuid().nullable().optional(),
  subject: z.string().min(1).max(200),
  htmlBody: z.string().min(1),
  textBody: z.string().optional(),
  listIds: z.array(z.string().uuid()).default([]),
  enabled: z.boolean().optional(),
});

export async function GET() {
  try {
    const workspace = await requireNonDeveloperWorkspace("member");
    return NextResponse.json({ schedules: await listSchedules(workspace.organization.id) });
  } catch (error) {
    return jsonErrorResponse(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const workspace = await requireNonDeveloperWorkspace("admin");
    const parsed = scheduleSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return validationErrorResponse(parsed.error, "Invalid schedule");

    const schedule = await createSchedule(workspace.organization.id, parsed.data);
    return NextResponse.json({ schedule }, { status: 201 });
  } catch (error) {
    return jsonErrorResponse(error);
  }
}
