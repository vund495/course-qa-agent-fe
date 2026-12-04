"use client";

import * as React from "react";
import type { QuestionPoint } from "@/lib/analytics-api";
import {
  buildAreaPath,
  buildSmoothPath,
  niceScale,
  PADDING,
  PLOT,
  VIEW,
  xPercent,
  yPercent,
} from "@/lib/analytics-transform";

interface LineChartProps {
  points: QuestionPoint[];
  height?: number;
  ariaLabel: string;
}

function formatDay(iso: string): string {
  const [, month, day] = iso.split("-");
  return month && day ? `${day}/${month}` : iso;
}

/**
 * Hand-rolled SVG line chart — the repo has no chart library and adding one
 * for a single page is not worth the bundle. Colours come from CSS variables
 * so the chart follows the active theme.
 *
 * `viewBox` + `preserveAspectRatio="none"` makes the plot responsive without
 * measuring the container, so there is no `useEffect` and no layout shift.
 * The trade-off is that the SVG is stretched non-uniformly, so markers and the
 * tooltip are HTML elements positioned by percentage rather than SVG shapes —
 * a circle drawn inside the viewBox would render as an ellipse.
 *
 * The curve is a monotone cubic Bezier (`buildSmoothPath`), not a plain
 * spline: a plain spline overshoots and would draw question counts that never
 * existed, which contradicts AC-02.
 */
export function LineChart({ points, height = 200, ariaLabel }: LineChartProps) {
  const [hovered, setHovered] = React.useState<number | null>(null);

  const questions = points.map((point) => point.questions);
  const answers = points.map((point) => point.answers);
  const maxValue = Math.max(...questions, ...answers, 0);
  const scale = niceScale(maxValue);

  // Five evenly spaced labels keep the axis readable at any window size.
  const labelIndexes = points.length
    ? Array.from({ length: Math.min(5, points.length) }, (_, index) =>
        Math.round((index * (points.length - 1)) / Math.max(1, Math.min(5, points.length) - 1)),
      )
    : [];

  const handlePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (points.length === 0) return;
    const rect = event.currentTarget.getBoundingClientRect();
    if (rect.width === 0) return;
    const ratio = (event.clientX - rect.left) / rect.width;
    const plotRatio = (ratio * VIEW - PADDING) / PLOT;
    const index = Math.round(plotRatio * (points.length - 1));
    setHovered(Math.min(Math.max(index, 0), points.length - 1));
  };

  const active = hovered === null ? null : points[hovered];
  const activeX = hovered === null ? 0 : xPercent(hovered, points.length);
  // Keep the tooltip inside the card at both ends of the axis.
  const tooltipLeft = Math.min(Math.max(activeX, 14), 86);
  // Anchor on the higher of the two points; flip the tooltip below it when the
  // point sits near the top so the bubble never escapes the card.
  const anchorY = active
    ? Math.min(yPercent(active.questions, scale.top), yPercent(active.answers, scale.top))
    : 0;
  const tooltipBelow = anchorY < 32;

  return (
    <div>
      <div className="mb-5 flex gap-2">
        <div className="relative shrink-0" style={{ height, width: 26 }}>
          {scale.ticks.map((tick) => (
            <span
              key={tick}
              className="absolute right-0 -translate-y-1/2 text-[10px] tabular-nums text-[#5A5A5A]"
              style={{ top: `${yPercent(tick, scale.top)}%` }}
            >
              {tick}
            </span>
          ))}
        </div>

        <div className="relative flex-1" style={{ height }}>
          <svg
            role="img"
            aria-label={ariaLabel}
            viewBox={`0 0 ${VIEW} ${VIEW}`}
            preserveAspectRatio="none"
            style={{ height, width: "100%" }}
            className="overflow-visible"
          >
            <defs>
              {/* Only the solid Questions series is filled: two overlapping
                  gradients would double up where the series cross and read as
                  a rendering bug. */}
              <linearGradient id="analytics-area-fill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--foreground)" stopOpacity={0.14} />
                <stop offset="100%" stopColor="var(--foreground)" stopOpacity={0} />
              </linearGradient>
            </defs>

            {scale.ticks.map((tick) => {
              // The zero line is the axis itself, so it sits one step darker
              // than the grid it belongs to.
              const isBaseline = tick === 0;
              return (
                <line
                  key={tick}
                  x1={0}
                  x2={VIEW}
                  y1={yPercent(tick, scale.top)}
                  y2={yPercent(tick, scale.top)}
                  stroke={isBaseline ? "#CFCFCF" : "#DADADA"}
                  strokeWidth={1}
                  vectorEffect="non-scaling-stroke"
                />
              );
            })}

            <path d={buildAreaPath(questions, scale.top)} fill="url(#analytics-area-fill)" />

            <path
              d={buildSmoothPath(answers, scale.top)}
              fill="none"
              stroke="var(--muted-foreground)"
              strokeWidth={1}
              strokeDasharray="3 2"
              vectorEffect="non-scaling-stroke"
            />
            <path
              d={buildSmoothPath(questions, scale.top)}
              fill="none"
              stroke="var(--foreground)"
              strokeWidth={1.5}
              vectorEffect="non-scaling-stroke"
            />
          </svg>

          {/* Data dots are HTML, not SVG circles: the viewBox is stretched
              non-uniformly, so an SVG circle would render as an ellipse. */}
          {points.map((point, index) =>
            point.questions > 0 && index !== hovered ? (
              <span
                key={point.date}
                aria-hidden
                className="pointer-events-none absolute h-1.5 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[var(--foreground)]"
                style={{
                  left: `${xPercent(index, points.length)}%`,
                  top: `${yPercent(point.questions, scale.top)}%`,
                }}
              />
            ) : null,
          )}

          <div
            className="absolute inset-0 cursor-crosshair"
            onPointerMove={handlePointerMove}
            onPointerLeave={() => setHovered(null)}
          />

          {active && hovered !== null ? (
            <>
              <div
                aria-hidden
                className="pointer-events-none absolute top-0 bottom-0 w-px bg-[#CFCFCF]"
                style={{ left: `${activeX}%` }}
              />
              <div
                aria-hidden
                className="pointer-events-none absolute h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-[var(--muted-foreground)]"
                style={{
                  left: `${activeX}%`,
                  top: `${yPercent(active.answers, scale.top)}%`,
                }}
              />
              <div
                aria-hidden
                className="pointer-events-none absolute h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-[var(--foreground)]"
                style={{
                  left: `${activeX}%`,
                  top: `${yPercent(active.questions, scale.top)}%`,
                }}
              />
              <div
                aria-hidden
                className={`pointer-events-none absolute z-10 -translate-x-1/2 rounded-md border border-[#DADADA] bg-white px-2 py-1.5 text-[11px] whitespace-nowrap shadow-sm ${
                  tooltipBelow ? "" : "-translate-y-full"
                }`}
                style={{
                  left: `${tooltipLeft}%`,
                  top: `${anchorY}%`,
                  marginTop: tooltipBelow ? 8 : -8,
                }}
              >
                <p className="font-semibold text-[#111111]">{formatDay(active.date)}</p>
                <p className="mt-0.5 flex items-center gap-1.5 text-[#5A5A5A]">
                  <span aria-hidden className="inline-block h-0.5 w-3 bg-[var(--foreground)]" />
                  Questions
                  <span className="ml-auto pl-2 tabular-nums font-medium text-[#111111]">
                    {active.questions}
                  </span>
                </p>
                <p className="mt-0.5 flex items-center gap-1.5 text-[#5A5A5A]">
                  <span
                    aria-hidden
                    className="inline-block h-0.5 w-3 border-t border-dashed border-[var(--muted-foreground)]"
                  />
                  Answers
                  <span className="ml-auto pl-2 tabular-nums font-medium text-[#111111]">
                    {active.answers}
                  </span>
                </p>
              </div>
            </>
          ) : null}

          <div className="absolute inset-x-0 top-full mt-1 h-4">
            {labelIndexes.map((index) => (
              <span
                key={index}
                className="absolute -translate-x-1/2 text-[11px] whitespace-nowrap text-[#5A5A5A]"
                style={{ left: `${xPercent(index, points.length)}%` }}
              >
                {formatDay(points[index].date)}
              </span>
            ))}
          </div>
        </div>
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-4 text-[11px] text-[#5A5A5A]">
        <span className="flex items-center gap-1.5">
          <span aria-hidden className="inline-block h-0.5 w-4 bg-[var(--foreground)]" />
          Questions
        </span>
        <span className="flex items-center gap-1.5">
          <span
            aria-hidden
            className="inline-block h-0.5 w-4 border-t border-dashed border-[var(--muted-foreground)]"
          />
          Answers
        </span>
        <span className="ml-auto">Peak: {maxValue}</span>
      </div>

      <table className="sr-only">
        <caption>{ariaLabel}</caption>
        <thead>
          <tr>
            <th scope="col">Date</th>
            <th scope="col">Questions</th>
            <th scope="col">Answers</th>
          </tr>
        </thead>
        <tbody>
          {points.map((point) => (
            <tr key={point.date}>
              <th scope="row">{point.date}</th>
              <td>{point.questions}</td>
              <td>{point.answers}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
