import { NextRequest, NextResponse } from "next/server";
import { jsonErrorResponse, requireProjectAccess } from "@/server/auth/authorization";
import { getProjectTrend, isAnalyticsWindow } from "@/server/services/analytics-trend.service";

export const dynamic = "force-dynamic";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await context.params;
    const access = await requireProjectAccess(slug, "member");
    const raw = request.nextUrl.searchParams.get("days");
    const days = raw === null ? 30 : Number(raw);
    const window = isAnalyticsWindow(days) ? days : 30;
    const trend = await getProjectTrend(access.project.id, window);
    return NextResponse.json({ window, trend });
  } catch (error) {
    return jsonErrorResponse(error);
  }
}
