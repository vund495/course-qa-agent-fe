"use client";

import * as React from "react";
import { motion, useReducedMotion } from "motion/react";
import { cn } from "@/lib/utils";

/**
 * Shared loading primitives for tab content.
 *
 * Tab pages fetch on mount, so for the first ~100ms they only have a placeholder
 * to show. A one-line "Loading…" paragraph makes that window read as a jolt: the
 * text appears, then whole cards replace it. These helpers keep the footprint of
 * the real layout (card outlines, row heights) and fade the real content in, so
 * the handoff is a subtle crossfade instead of a pop.
 */

/** A single placeholder line, sized like the text it stands in for. */
export function SkeletonLine({ className }: { className?: string }) {
  return <div aria-hidden className={cn("skeleton-shimmer rounded bg-[#EDEDED]", className)} />;
}

/** Card-shaped placeholder: same border, radius and padding as a real panel. */
export function SkeletonCard({
  className,
  children,
}: {
  className?: string;
  children?: React.ReactNode;
}) {
  return (
    <div
      aria-hidden
      className={cn(
        "skeleton-shimmer rounded-xl border border-[#DADADA] bg-white p-5 shadow-sm [--skeleton-sheen:rgba(17,17,17,0.05)]",
        className,
      )}
    >
      {children}
    </div>
  );
}

/**
 * Row-shaped placeholder for list/table bodies. Renders inside whatever card
 * or table wrapper the page already has, so the container's border and header
 * stay put and only the body swaps when data lands.
 */
export function SkeletonRows({
  rows = 6,
  columns = 4,
}: {
  rows?: number;
  columns?: number;
}) {
  return (
    <div aria-hidden>
      {Array.from({ length: rows }).map((_, r) => (
        <div
          key={r}
          className="flex items-center gap-4 border-b border-[#F0F0F0] px-5 py-4 last:border-0"
        >
          {Array.from({ length: columns }).map((_, c) => (
            <SkeletonLine
              key={c}
              className={cn("h-3.5", c === 0 ? "w-1/3" : "flex-1")}
            />
          ))}
        </div>
      ))}
    </div>
  );
}

/**
 * Whole-page placeholder for a route's `loading.tsx`. Keeps the header block
 * and the card body's footprint so the real page does not shift when it lands.
 */
export function PageSkeleton({
  rows = 6,
  columns = 4,
}: {
  rows?: number;
  columns?: number;
}) {
  return (
    <div role="status" aria-label="Loading" className="w-full px-6 pt-8 pb-12 space-y-6">
      <div className="space-y-2">
        <SkeletonLine className="h-6 w-48" />
        <SkeletonLine className="h-3.5 w-72" />
      </div>
      <div className="rounded-xl border border-[#DADADA] bg-white overflow-hidden">
        <SkeletonRows rows={rows} columns={columns} />
      </div>
    </div>
  );
}

/**
 * Fades content in once its data has landed. Opacity only — a transform here
 * would grow the inner scroller's overflow and make the scrollbar flicker.
 *
 * Starts at 0.6, never 0: the skeleton is already gone by the time this mounts,
 * so an opacity-0 start paints one blank frame and reads as a flash.
 */
export function Reveal({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const reduce = useReducedMotion();
  if (reduce) return <div className={className}>{children}</div>;
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0.6 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.18, ease: "easeOut" }}
    >
      {children}
    </motion.div>
  );
}
