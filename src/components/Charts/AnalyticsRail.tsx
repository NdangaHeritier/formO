"use client";

import { Children, useCallback, useEffect, useRef, useState } from "react";
import { Icon } from "@/components/Global/Icon";

const GRID: Record<1 | 2 | 3 | 4, string> = {
  1: "md:grid-cols-1",
  2: "md:grid-cols-2",
  3: "md:grid-cols-3",
  4: "md:grid-cols-4",
};

/**
 * One DOM for both breakpoints: a native scroll-snap rail on phones (real touch
 * gestures, no drag library) and the existing grid from `md` upward. Slides
 * reveal as they enter the viewport and stay fully visible afterwards.
 */
export default function AnalyticsRail({
  columns = 3,
  label,
  children,
}: {
  columns?: 1 | 2 | 3 | 4;
  label: string;
  children: React.ReactNode;
}) {
  const railRef = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  const slides = Children.toArray(children);

  const stepWidth = useCallback(() => {
    const first = railRef.current?.firstElementChild;
    return first?.getBoundingClientRect().width || railRef.current?.clientWidth || 1;
  }, []);

  const handleScroll = useCallback(() => {
    const rail = railRef.current;
    if (!rail) return;
    setIndex(Math.max(0, Math.min(slides.length - 1, Math.round(rail.scrollLeft / stepWidth()))));
  }, [slides.length, stepWidth]);

  const go = useCallback(
    (direction: -1 | 1) => {
      railRef.current?.scrollBy({
        left: direction * stepWidth(),
        behavior: "smooth",
      });
    },
    [stepWidth]
  );

  useEffect(() => {
    const rail = railRef.current;
    if (!rail) return;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) entry.target.classList.add("slide-visible");
        }
      },
      { root: rail, threshold: 0.35 }
    );
    Array.from(rail.children).forEach((child) => observer.observe(child));
    return () => observer.disconnect();
  }, [slides.length]);

  return (
    <div className="min-w-0">
      <div
        ref={railRef}
        onScroll={handleScroll}
        aria-label={label}
        className={`analytics-rail flex snap-x snap-mandatory gap-4 overflow-x-auto pb-3 md:grid ${GRID[columns]} md:gap-5 md:overflow-visible md:pb-0`}
      >
        {slides.map((slide, position) => (
          <div
            key={position}
            className="w-[min(84vw,28rem)] shrink-0 snap-start md:w-auto md:shrink"
          >
            {slide}
          </div>
        ))}
      </div>

      <div className="mt-3 flex items-center justify-center gap-4 md:hidden">
        <button
          type="button"
          aria-label="Previous card"
          disabled={index === 0}
          onClick={() => go(-1)}
          className="rounded-full border border-zinc-200 p-2 text-zinc-600 outline-none disabled:opacity-40 focus-visible:ring-2 focus-visible:ring-zinc-900 dark:border-zinc-800 dark:text-zinc-300 dark:focus-visible:ring-zinc-100"
        >
          <Icon name="ArrowLeft" size={18} />
        </button>
        <span aria-live="polite" className="text-xs font-semibold tabular-nums text-zinc-500 dark:text-zinc-400">
          {index + 1} / {slides.length}
        </span>
        <button
          type="button"
          aria-label="Next card"
          disabled={index === slides.length - 1}
          onClick={() => go(1)}
          className="rounded-full border border-zinc-200 p-2 text-zinc-600 outline-none disabled:opacity-40 focus-visible:ring-2 focus-visible:ring-zinc-900 dark:border-zinc-800 dark:text-zinc-300 dark:focus-visible:ring-zinc-100"
        >
          <Icon name="ArrowRight" size={18} />
        </button>
      </div>
    </div>
  );
}
