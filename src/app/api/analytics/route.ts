import { NextRequest, NextResponse } from "next/server";
import { jsonErrorResponse, requireDeveloperWorkspace } from "@/server/auth/authorization";
import { getWorkspaceAnalytics } from "@/server/services/analytics.service";
import { getWorkspaceTrend, isAnalyticsWindow } from "@/server/services/analytics-trend.service";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const workspace = await requireDeveloperWorkspace("member");
    const raw = request.nextUrl.searchParams.get("days");
    const days = raw === null ? 30 : Number(raw);
    const window = isAnalyticsWindow(days) ? days : 30;
    const [analytics, trend] = await Promise.all([
      getWorkspaceAnalytics(workspace.organization.id),
      getWorkspaceTrend(workspace.organization.id, window),
    ]);
    return NextResponse.json({ ...analytics, window, trend });
  } catch (error) {
    return jsonErrorResponse(error);
  }
}
