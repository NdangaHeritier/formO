import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  jsonErrorResponse,
  requireNonDeveloperWorkspace,
  validationErrorResponse,
} from "@/server/auth/authorization";
import {
  deleteSchedule,
  setScheduleEnabled,
  updateSchedule,
} from "@/server/services/message-schedule.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const updateSchema = z
  .object({
    name: z.string().min(1).max(200).optional(),
    timezone: z.string().min(1).max(64).optional(),
    hour: z.number().int().min(0).max(23).optional(),
    minute: z.number().int().min(0).max(59).optional(),
    templateId: z.string().uuid().nullable().optional(),
    subject: z.string().min(1).max(200).optional(),
    htmlBody: z.string().min(1).optional(),
    textBody: z.string().optional(),
    listIds: z.array(z.string().uuid()).optional(),
    enabled: z.boolean().optional(),
  })
  .strict();

type RouteContext = { params: Promise<{ id: string }> };

export async function PATCH(request: NextRequest, { params }: RouteContext) {
  try {
    const workspace = await requireNonDeveloperWorkspace("admin");
    const { id } = await params;
    const parsed = updateSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return validationErrorResponse(parsed.error, "Invalid schedule update");

    const data = parsed.data;
    const schedule =
      Object.keys(data).length === 1 && data.enabled !== undefined
        ? await setScheduleEnabled(workspace.organization.id, id, data.enabled)
        : await updateSchedule(workspace.organization.id, id, data);
    return NextResponse.json({ schedule });
  } catch (error) {
    return jsonErrorResponse(error);
  }
}

export async function DELETE(_request: NextRequest, { params }: RouteContext) {
  try {
    const workspace = await requireNonDeveloperWorkspace("admin");
    const { id } = await params;
    await deleteSchedule(workspace.organization.id, id);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return jsonErrorResponse(error);
  }
}
