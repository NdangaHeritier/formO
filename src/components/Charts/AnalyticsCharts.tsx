"use client";

import { useCallback, useEffect, useState } from "react";
import { useToast } from "@/components/Global/Toast";
import { SkeletonMetricCard } from "@/components/Global/Skeleton";
import type { AnalyticsSeries } from "@/lib/analytics-series";
import type { AnalyticsWindow } from "@/server/services/analytics-trend.service";
import AnalyticsRail from "./AnalyticsRail";
import ChartCard from "./ChartCard";
import DeliveryBreakdown from "./DeliveryBreakdown";
import TopFormsChart from "./TopFormsChart";
import TrendChart from "./TrendChart";
import WindowSelector from "./WindowSelector";

type TrendResponse = { window: AnalyticsWindow; trend: AnalyticsSeries };

export default function AnalyticsCharts({
  scope,
  slug,
}: {
  scope: "workspace" | "project";
  slug?: string;
}) {
  const toast = useToast();
  const [days, setDays] = useState<AnalyticsWindow>(30);
  const [series, setSeries] = useState<AnalyticsSeries | null>(null);
  const [loading, setLoading] = useState(true);

  const endpoint =
    scope === "workspace"
      ? `/api/analytics?days=${days}`
      : `/api/projects/slug/${encodeURIComponent(slug ?? "")}/analytics?days=${days}`;

  const load = useCallback(() => {
    setLoading(true);
    fetch(endpoint)
      .then(async (response) => {
        if (!response.ok) throw new Error("Could not load analytics");
        return (await response.json()) as TrendResponse;
      })
      .then((data) => setSeries(data.trend))
      .catch(() => toast.error("Could not load analytics."))
      .finally(() => setLoading(false));
  }, [endpoint, toast]);

  useEffect(() => {
    Promise.resolve().then(load);
  }, [load]);

  return (
    <section className="grid grid-cols-1 gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="grid grid-cols-1 gap-0.5">
          <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">Activity insights</h2>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            Submissions and delivery outcomes across the selected window.
          </p>
        </div>
        <WindowSelector value={days} onChange={setDays} />
      </div>

      {loading && !series ? (
        <AnalyticsRail columns={3} label="Analytics loading">
          <SkeletonMetricCard />
          <SkeletonMetricCard />
          <SkeletonMetricCard />
        </AnalyticsRail>
      ) : (
        <AnalyticsRail columns={3} label="Analytics charts">
          <ChartCard
            title="Submissions over time"
            description="Daily volume with failed submissions marked in amber."
          >
            <TrendChart data={series?.daily ?? []} />
          </ChartCard>
          <ChartCard title="Delivery outcomes" description="Where submissions ended up.">
            <DeliveryBreakdown outcomes={series?.outcomes ?? { sent: 0, failed: 0, pending: 0, spam: 0 }} />
          </ChartCard>
          <ChartCard title="Top forms" description="Forms with the most submissions.">
            <TopFormsChart forms={series?.topForms ?? []} />
          </ChartCard>
        </AnalyticsRail>
      )}
    </section>
  );
}
