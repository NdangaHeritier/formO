import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { jsonErrorResponse, validationErrorResponse } from "@/server/auth/authorization";
import { requirePlatformAdmin } from "@/server/auth/platform-admin";
import { deleteNewsletterIssue, updateNewsletterIssue } from "@/server/services/newsletter.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const updateSchema = z.object({
  subject: z.string().min(1).max(200).optional(),
  htmlBody: z.string().min(1).optional(),
  textBody: z.string().optional(),
  audienceFilter: z
    .object({
      interest: z.enum(["developer", "non_developer"]).optional(),
      role: z.string().max(64).optional(),
    })
    .strict()
    .nullable()
    .optional(),
  publishAt: z.string().datetime().optional(),
  status: z.enum(["draft", "scheduled", "sent", "canceled"]).optional(),
});

type RouteContext = { params: Promise<{ id: string }> };

export async function PATCH(request: NextRequest, { params }: RouteContext) {
  try {
    await requirePlatformAdmin();
    const { id } = await params;
    const body = await request.json().catch(() => null);
    const parsed = updateSchema.safeParse(body);
    if (!parsed.success) return validationErrorResponse(parsed.error, "Invalid newsletter update payload");

    const { publishAt, audienceFilter, ...fields } = parsed.data;
    const issue = await updateNewsletterIssue(id, {
      ...fields,
      ...(audienceFilter != null ? { audienceFilter } : {}),
      ...(publishAt !== undefined ? { publishAt: new Date(publishAt) } : {}),
    });
    return NextResponse.json({ issue });
  } catch (error) {
    return jsonErrorResponse(error);
  }
}

export async function DELETE(_request: NextRequest, { params }: RouteContext) {
  try {
    await requirePlatformAdmin();
    const { id } = await params;
    await deleteNewsletterIssue(id);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return jsonErrorResponse(error);
  }
}
