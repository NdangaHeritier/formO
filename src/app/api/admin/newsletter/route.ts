import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { jsonErrorResponse, validationErrorResponse } from "@/server/auth/authorization";
import { requirePlatformAdmin } from "@/server/auth/platform-admin";
import {
  createNewsletterIssue,
  getAudienceCount,
  listNewsletterIssues,
} from "@/server/services/newsletter.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const audienceFilterSchema = z
  .object({
    interest: z.enum(["developer", "non_developer"]).optional(),
    role: z.string().max(64).optional(),
  })
  .strict();

const createSchema = z.object({
  subject: z.string().min(1).max(200),
  htmlBody: z.string().min(1),
  textBody: z.string().optional(),
  audienceFilter: audienceFilterSchema.nullable().optional(),
  publishAt: z.string().datetime(),
});

export async function GET() {
  try {
    await requirePlatformAdmin();
    return NextResponse.json({
      issues: await listNewsletterIssues(),
      audienceCount: await getAudienceCount(null),
    });
  } catch (error) {
    return jsonErrorResponse(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const { user } = await requirePlatformAdmin();
    const body = await request.json().catch(() => null);
    const parsed = createSchema.safeParse(body);
    if (!parsed.success) return validationErrorResponse(parsed.error, "Invalid newsletter payload");

    const { publishAt, audienceFilter, ...fields } = parsed.data;
    const issue = await createNewsletterIssue({
      ...fields,
      ...(audienceFilter != null ? { audienceFilter } : {}),
      publishAt: new Date(publishAt),
      createdById: user.id,
    });
    return NextResponse.json({ issue }, { status: 201 });
  } catch (error) {
    return jsonErrorResponse(error);
  }
}
