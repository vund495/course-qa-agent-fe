"use client";

import * as React from "react";
import type { AnswerQuality } from "@/lib/analytics-api";

interface DonutChartProps {
  quality: AnswerQuality;
  ariaLabel: string;
}

const SIZE = 40;
const CENTER = SIZE / 2;
const RADIUS = 15.9155;
const STROKE = 6;
/** Extra thickness on the hovered arc, so it reads as lifting off the ring. */
const STROKE_HOVER = 8;
/** Horizontal room on each side for the leader lines and their labels. */
const PAD_X = 24;
/** Vertical room above and below the ring. */
const PAD_Y = 8;
/** Minimum vertical gap between two labels on the same side, in viewBox units. */
const LABEL_GAP = 6;
/** How far the two non-hovered arcs fade back. */
const DIM = 0.3;
const TRANSITION = "stroke 150ms ease, stroke-width 150ms ease, opacity 150ms ease";

type Segment = {
  key: string;
  label: string;
  value: number;
  color: string;
  /** Same hue, lifted in lightness, so the hovered arc reads as lit up. */
  hoverColor: string;
};

type Callout = {
  from: { x: number; y: number };
  elbow: { x: number; y: number };
  labelX: number;
  labelY: number;
  anchor: "start" | "end";
};

/** Point on the ring at `angle` degrees, measured clockwise from 12 o'clock. */
function polar(angle: number, radius: number): { x: number; y: number } {
  const radians = ((angle - 90) * Math.PI) / 180;
  return {
    x: CENTER + radius * Math.cos(radians),
    y: CENTER + radius * Math.sin(radians),
  };
}

/**
 * Arc from `start` to `end` (degrees, clockwise). Returns a full circle for a
 * 360° sweep, because a single `A` command cannot close on itself.
 */
function arcPath(start: number, end: number): string {
  const sweep = end - start;
  if (sweep <= 0) return "";

  if (sweep >= 359.999) {
    const top = polar(0, RADIUS);
    const bottom = polar(180, RADIUS);
    return `M ${top.x} ${top.y} A ${RADIUS} ${RADIUS} 0 1 1 ${bottom.x} ${bottom.y} A ${RADIUS} ${RADIUS} 0 1 1 ${top.x} ${top.y}`;
  }

  const from = polar(start, RADIUS);
  const to = polar(end, RADIUS);
  const largeArc = sweep > 180 ? 1 : 0;
  return `M ${from.x} ${from.y} A ${RADIUS} ${RADIUS} 0 ${largeArc} 1 ${to.x} ${to.y}`;
}

/**
 * Push labels apart so two callouts on the same side never overlap.
 *
 * Labels are laid out from their natural mid-angle position, then swept top to
 * bottom and nudged down whenever one sits closer than `LABEL_GAP` to the one
 * above it. If the sweep runs past the bottom of the box it is shifted back up
 * as a block, which keeps the whole group inside the viewBox.
 */
function spreadLabels(items: { y: number; index: number }[], min: number, max: number) {
  const sorted = [...items].sort((a, b) => a.y - b.y);
  const placed: number[] = [];

  for (const item of sorted) {
    const previous = placed[placed.length - 1];
    placed.push(previous === undefined ? item.y : Math.max(item.y, previous + LABEL_GAP));
  }

  const overflow = (placed[placed.length - 1] ?? min) - max;
  const shift = overflow > 0 ? overflow : 0;

  const result = new Map<number, number>();
  sorted.forEach((item, position) => {
    result.set(item.index, Math.max(min, placed[position] - shift));
  });
  return result;
}

/**
 * Three-part donut drawn as explicit SVG arcs, with a leader line and a
 * percentage callout per segment.
 *
 * Arcs are used instead of `stroke-dasharray` on a `<circle>` because the real
 * circumference (`2π × 15.9155 = 99.9997`) never equals the nominal 100 the
 * dash values are derived from. That sub-pixel mismatch leaves a hairline gap
 * between adjacent segments, which shows the background through and makes the
 * seam look crooked. Adjacent arcs here share the exact same endpoint, so the
 * ring closes cleanly.
 *
 * The colours are semantic, not decorative: the app already uses green for
 * "good" and terracotta for "bad" (answer feedback, ticket status, quiz
 * results), so the donut reuses those exact values. "No rating" is a neutral
 * grey because it is an absence of signal, not a verdict.
 *
 * Hovering an arc (or its legend row) lifts it: the stroke thickens, the colour
 * brightens, it is repainted last so it sits above its neighbours, and the other
 * two fade back. The contrast is what makes it read as "in front" — brightness
 * alone would not, because the grey segment is already the lightest of the three.
 */
export function DonutChart({ quality, ariaLabel }: DonutChartProps) {
  const [hovered, setHovered] = React.useState<string | null>(null);

  const segments: Segment[] = [
    {
      key: "helpful",
      label: "Helpful",
      value: quality.helpful,
      color: "#137A4B",
      hoverColor: "#1DA56A",
    },
    {
      key: "not_helpful",
      label: "Not helpful",
      value: quality.not_helpful,
      color: "#C4644C",
      hoverColor: "#DE8570",
    },
    {
      key: "no_feedback",
      label: "No rating",
      value: quality.no_feedback,
      color: "#A0A0A0",
      hoverColor: "#C0C0C0",
    },
  ];

  const total = segments.reduce((sum, segment) => sum + segment.value, 0);
  const rated = quality.helpful + quality.not_helpful;

  if (total === 0) {
    return (
      <p className="rounded-lg border border-[#DADADA] bg-white px-4 py-8 text-center text-[13px] text-[#5A5A5A]">
        No ratings yet.
      </p>
    );
  }

  const ringEdge = RADIUS + STROKE / 2;
  const labelX = CENTER + ringEdge + 8;
  const minY = 4;
  const maxY = SIZE - 4;

  let cursor = 0;
  const arcs = segments.map((segment, index) => {
    const isLast = index === segments.length - 1;
    const start = cursor;
    const sweep = (segment.value / total) * 360;
    const end = cursor + sweep;
    cursor = end;
    // Butt caps meeting at an angle leave a wedge-shaped notch on the outer
    // edge of the ring. Each arc is started a fraction of a degree early so it
    // paints over the tail of the previous one, and the last arc is also
    // extended past 360° so it covers the seam back to the first arc. 0.4° is
    // 0.1% of the ring — invisible as a proportion, enough to close the seam.
    const overlap = segment.value > 0 ? 0.4 : 0;
    const midAngle = start + sweep / 2;
    return {
      ...segment,
      share: Math.round((segment.value / total) * 100),
      path: arcPath(index > 0 ? start - overlap : start, isLast ? end + overlap : end),
      midAngle,
      visible: segment.value > 0,
    };
  });

  // Right-hand labels are placed first so the two sides are independent.
  const rightItems = arcs
    .map((arc, index) => ({ arc, index }))
    .filter(({ arc }) => arc.visible && Math.cos(((arc.midAngle - 90) * Math.PI) / 180) >= 0)
    .map(({ arc, index }) => ({
      index,
      y: Math.min(Math.max(CENTER + Math.sin(((arc.midAngle - 90) * Math.PI) / 180) * ringEdge, minY), maxY),
    }));

  const leftItems = arcs
    .map((arc, index) => ({ arc, index }))
    .filter(({ arc }) => arc.visible && Math.cos(((arc.midAngle - 90) * Math.PI) / 180) < 0)
    .map(({ arc, index }) => ({
      index,
      y: Math.min(Math.max(CENTER + Math.sin(((arc.midAngle - 90) * Math.PI) / 180) * ringEdge, minY), maxY),
    }));

  const rightY = spreadLabels(rightItems, minY, maxY);
  const leftY = spreadLabels(leftItems, minY, maxY);

  const callouts = new Map<number, Callout>();
  arcs.forEach((arc, index) => {
    if (!arc.visible) return;
    const isRight = Math.cos(((arc.midAngle - 90) * Math.PI) / 180) >= 0;
    const y = (isRight ? rightY : leftY).get(index);
    if (y === undefined) return;
    callouts.set(index, {
      from: polar(arc.midAngle, ringEdge),
      elbow: { x: CENTER + (isRight ? 1 : -1) * (ringEdge + 4), y },
      labelX: isRight ? labelX : CENTER - ringEdge - 8,
      labelY: y,
      anchor: isRight ? "start" : "end",
    });
  });

  // The hovered arc is painted last so its extra thickness is not clipped by a
  // neighbour drawn on top of it.
  const orderedArcs = hovered
    ? [...arcs.filter((arc) => arc.key !== hovered), ...arcs.filter((arc) => arc.key === hovered)]
    : arcs;

  return (
    <div role="img" aria-label={ariaLabel}>
      <svg
        viewBox={`${-PAD_X} ${-PAD_Y} ${SIZE + PAD_X * 2} ${SIZE + PAD_Y * 2}`}
        className="mx-auto h-[185px] w-full max-w-[255px]"
        onMouseLeave={() => setHovered(null)}
      >
        {orderedArcs.map((arc) => {
          if (!arc.path) return null;
          const isHovered = hovered === arc.key;
          const isDimmed = hovered !== null && !isHovered;
          return (
            <path
              key={arc.key}
              d={arc.path}
              fill="none"
              strokeLinecap="butt"
              onMouseEnter={() => setHovered(arc.key)}
              style={{
                stroke: isHovered ? arc.hoverColor : arc.color,
                strokeWidth: isHovered ? STROKE_HOVER : STROKE,
                opacity: isDimmed ? DIM : 1,
                transition: TRANSITION,
              }}
            />
          );
        })}

        {arcs.map((arc, index) => {
          const callout = callouts.get(index);
          if (!callout) return null;
          const isHovered = hovered === arc.key;
          const isDimmed = hovered !== null && !isHovered;
          return (
            <g
              key={`${arc.key}-callout`}
              // Never let the leader line steal the hover from the arc it points at.
              pointerEvents="none"
              style={{ opacity: isDimmed ? DIM : 1, transition: TRANSITION }}
            >
              <polyline
                points={`${callout.from.x},${callout.from.y} ${callout.elbow.x},${callout.elbow.y} ${callout.labelX},${callout.labelY}`}
                fill="none"
                stroke={arc.color}
                strokeWidth={isHovered ? 0.9 : 0.5}
                strokeLinecap="round"
                strokeLinejoin="round"
                style={{ transition: TRANSITION }}
              />
              <text
                x={callout.labelX + (callout.anchor === "start" ? 1.2 : -1.2)}
                y={callout.labelY}
                textAnchor={callout.anchor}
                dominantBaseline="middle"
                fontSize={isHovered ? 5.2 : 4.4}
                fontWeight={600}
                fill="#111111"
                style={{ transition: "font-size 150ms ease" }}
              >
                {arc.share}%
              </text>
            </g>
          );
        })}

        {/* The headline rate sits in the hole, so the ring and the number read
            as one object instead of two separate blocks. */}
        <text
          x={CENTER}
          y={CENTER - 1.5}
          textAnchor="middle"
          dominantBaseline="middle"
          fontSize={7.5}
          fontWeight={700}
          fill="#111111"
        >
          {rated === 0 ? "—" : `${Math.round(quality.helpful_rate * 100)}%`}
        </text>
        <text
          x={CENTER}
          y={CENTER + 5.5}
          textAnchor="middle"
          dominantBaseline="middle"
          fontSize={3}
          fill="#5A5A5A"
        >
          satisfaction
        </text>
      </svg>

      <p className="mt-0.5 text-center text-[11px] text-[#5A5A5A]">
        {rated === 0 ? "No ratings yet" : `from ${rated} of ${total} answers rated`}
      </p>

      <ul className="mx-auto mt-3 flex w-full max-w-[210px] flex-col gap-1.5 text-[12px]">
        {segments.map((segment) => {
          const isHovered = hovered === segment.key;
          return (
            <li
              key={segment.key}
              onMouseEnter={() => setHovered(segment.key)}
              onMouseLeave={() => setHovered(null)}
              className={`-mx-1.5 flex items-center gap-2 rounded px-1.5 py-0.5 transition-colors ${
                isHovered ? "bg-[#F5F5F5]" : ""
              }`}
            >
              <span
                aria-hidden
                className="inline-block h-2.5 w-2.5 shrink-0 rounded-sm transition-colors"
                style={{ background: isHovered ? segment.hoverColor : segment.color }}
              />
              <span className="text-[#5A5A5A]">{segment.label}</span>
              <span className="ml-auto tabular-nums text-[#111111]">{segment.value}</span>
            </li>
          );
        })}
      </ul>

      <table className="sr-only">
        <caption>{ariaLabel}</caption>
        <thead>
          <tr>
            <th scope="col">Group</th>
            <th scope="col">Count</th>
            <th scope="col">Share</th>
          </tr>
        </thead>
        <tbody>
          {segments.map((segment) => (
            <tr key={segment.key}>
              <th scope="row">{segment.label}</th>
              <td>{segment.value}</td>
              <td>{Math.round((segment.value / total) * 100)}%</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
