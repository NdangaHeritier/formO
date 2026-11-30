"use client";

import { useMemo, useState } from "react";
import { scaleLinear, scaleTime } from "d3-scale";
import { area, curveMonotoneX, line } from "d3-shape";
import type { DailyPoint } from "@/lib/analytics-series";

const W = 640;
const H = 224;
const M = { top: 12, right: 12, bottom: 28, left: 28 };

function parseDay(date: string): Date {
  return new Date(`${date}T00:00:00Z`);
}

function formatDay(date: string): string {
  return new Date(`${date}T00:00:00Z`).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}

export default function TrendChart({ data }: { data: DailyPoint[] }) {
  const [active, setActive] = useState<number | null>(null);

  const geometry = useMemo(() => {
    if (data.length === 0) return null;
    const x = scaleTime()
      .domain([parseDay(data[0].date), parseDay(data[data.length - 1].date)])
      .range([M.left, W - M.right]);
    const max = Math.max(1, ...data.map((point) => Math.max(point.submissions, point.failed)));
    const y = scaleLinear().domain([0, max]).nice().range([H - M.bottom, M.top]);

    const submissionsLine = line<DailyPoint>()
      .x((point) => x(parseDay(point.date)))
      .y((point) => y(point.submissions))
      .curve(curveMonotoneX)(data);
    const failedLine = line<DailyPoint>()
      .x((point) => x(parseDay(point.date)))
      .y((point) => y(point.failed))
      .curve(curveMonotoneX)(data);
    const fill = area<DailyPoint>()
      .x((point) => x(parseDay(point.date)))
      .y0(y(0))
      .y1((point) => y(point.submissions))
      .curve(curveMonotoneX)(data);

    const ticks = y.ticks(3).map((tick) => ({ value: tick, y: y(tick) }));
    const xTicks = [0, Math.floor((data.length - 1) / 2), data.length - 1].map((index) => ({
      index,
      label: formatDay(data[index].date),
      x: x(parseDay(data[index].date)),
    }));

    return { x, y, submissionsLine, failedLine, fill, ticks, xTicks };
  }, [data]);

  if (!geometry) {
    return (
      <p className="py-16 text-center text-sm text-zinc-500 dark:text-zinc-400">
        Not enough data yet.
      </p>
    );
  }

  const point = active === null ? null : data[active];
  const activeX = point ? geometry.x(parseDay(point.date)) : 0;
  const activeY = point ? geometry.y(point.submissions) : 0;

  const onPointerMove = (event: React.PointerEvent<SVGSVGElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const relative = ((event.clientX - rect.left) / rect.width) * W;
    const ratio = Math.max(0, Math.min(1, (relative - M.left) / (W - M.left - M.right)));
    setActive(Math.round(ratio * (data.length - 1)));
  };

  return (
    <div className="relative">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="chart-enter h-auto w-full touch-pan-y outline-none focus-visible:ring-2 focus-visible:ring-zinc-900 dark:focus-visible:ring-zinc-100"
        role="img"
        aria-label={`Submissions per day over ${data.length} days`}
        tabIndex={0}
        onPointerMove={onPointerMove}
        onPointerLeave={() => setActive(null)}
        onKeyDown={(event) => {
          if (event.key === "ArrowRight") {
            event.preventDefault();
            setActive((current) => Math.min(data.length - 1, (current ?? -1) + 1));
          }
          if (event.key === "ArrowLeft") {
            event.preventDefault();
            setActive((current) => Math.max(0, (current ?? data.length) - 1));
          }
          if (event.key === "Escape") setActive(null);
        }}
      >
        {geometry.ticks.map((tick) => (
          <g key={tick.value}>
            <line
              x1={M.left}
              x2={W - M.right}
              y1={tick.y}
              y2={tick.y}
              className="stroke-zinc-200 dark:stroke-zinc-800"
              strokeWidth={1}
            />
            <text
              x={M.left - 8}
              y={tick.y + 3}
              textAnchor="end"
              className="fill-zinc-400 text-[10px] dark:fill-zinc-500"
            >
              {tick.value}
            </text>
          </g>
        ))}

        <path d={geometry.fill ?? undefined} className="fill-zinc-900/10 dark:fill-zinc-100/10" />
        <path
          d={geometry.submissionsLine ?? undefined}
          className="chart-line stroke-zinc-900 dark:stroke-zinc-100"
          fill="none"
          strokeWidth={2}
        />
        <path
          d={geometry.failedLine ?? undefined}
          className="stroke-amber-600 dark:stroke-amber-400"
          fill="none"
          strokeWidth={1.5}
          strokeDasharray="5 5"
        />

        {geometry.xTicks.map((tick) => (
          <text
            key={tick.index}
            x={tick.x}
            y={H - 8}
            textAnchor={tick.index === 0 ? "start" : tick.index === data.length - 1 ? "end" : "middle"}
            className="fill-zinc-400 text-[10px] dark:fill-zinc-500"
          >
            {tick.label}
          </text>
        ))}

        {point ? (
          <g>
            <line
              x1={activeX}
              x2={activeX}
              y1={M.top}
              y2={H - M.bottom}
              className="stroke-amber-500/60"
              strokeWidth={1}
            />
            <circle cx={activeX} cy={activeY} r={4} className="fill-amber-600 dark:fill-amber-400" />
          </g>
        ) : null}
      </svg>

      {point ? (
        <div
          className="pointer-events-none absolute top-2 rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs shadow-lg dark:border-zinc-800 dark:bg-zinc-900"
          style={{ left: `${Math.min(80, Math.max(2, (activeX / W) * 100))}%` }}
        >
          <span className="font-semibold text-zinc-900 dark:text-zinc-100">{formatDay(point.date)}</span>
          <span className="ml-2 text-zinc-600 dark:text-zinc-300">{point.submissions} submissions</span>
          {point.failed > 0 ? (
            <span className="ml-2 text-amber-700 dark:text-amber-300">{point.failed} failed</span>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
