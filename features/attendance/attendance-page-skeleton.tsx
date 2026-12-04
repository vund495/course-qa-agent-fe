"use client";

import * as React from "react";
import { PageContainer } from "@/components/shared/PageShell";
import { SkeletonLine, SkeletonRows } from "@/components/shared/page-skeleton";

/**
 * The one loading surface for `/teacher/attendance`.
 *
 * The page used to hand off between four placeholders of different heights
 * (route `loading.tsx`, a `h-32` box while classes loaded, the workspace grid,
 * and the summary spinner), so the content jumped 7 times in ~300ms. Every
 * layer now renders this same footprint, which is why the handoff is a
 * crossfade instead of a jump.
 *
 * Heights mirror the real blocks: header 92px, three info cards, week picker,
 * the 1/3 + 3/4 session grid, and the summary table.
 */
export function AttendancePageSkeleton() {
  return (
    <PageContainer className="flex flex-col gap-6" role="status" aria-label="Loading attendance">
      {/* ClassPageHeader — same gradient so the dark band does not flash grey. */}
      <div
        aria-hidden
        className="-mx-6 -mt-8 flex min-h-[92px] flex-col justify-center gap-2 border border-[#45698B] bg-[linear-gradient(112deg,#294D72_0%,#365F85_68%,#47759A_100%)] px-6 py-3"
      >
        <SkeletonLine className="h-6 w-40 bg-white/25" />
        <SkeletonLine className="h-3.5 w-72 bg-white/15" />
      </div>

      {/* TrainerDayStatus — real block is 161px: title row, description, chip row. */}
      <div aria-hidden className="min-h-[161px] rounded-xl border border-[#DADADA] bg-white p-4 shadow-xs">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-2">
            <SkeletonLine className="h-4 w-44" />
            <SkeletonLine className="h-3 w-64" />
            <div className="flex gap-2 pt-1">
              <SkeletonLine className="h-6 w-28 rounded-full" />
              <SkeletonLine className="h-6 w-24 rounded-full" />
            </div>
          </div>
          <div className="flex gap-2">
            <SkeletonLine className="h-8 w-24 rounded-md" />
            <SkeletonLine className="h-8 w-24 rounded-md" />
          </div>
        </div>
      </div>

      {/* ClassLeaveControls */}
      <div aria-hidden className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#DADADA] bg-white p-4">
        <div className="space-y-2">
          <SkeletonLine className="h-4 w-32" />
          <SkeletonLine className="h-3 w-72" />
        </div>
        <div className="flex gap-2">
          <SkeletonLine className="h-8 w-20 rounded-md" />
          <SkeletonLine className="h-8 w-20 rounded-md" />
        </div>
      </div>

      {/* ClassHolidayCalendar — real block is 174px: header row plus one entry. */}
      <div aria-hidden className="rounded-xl border border-[#DADADA] bg-white p-4 shadow-xs sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <SkeletonLine className="size-8 rounded-lg" />
            <SkeletonLine className="h-4 w-40" />
          </div>
          <SkeletonLine className="h-8 w-28 rounded-md" />
        </div>
        <div className="mt-4 flex items-center gap-3 rounded-lg border border-[#F0F0F0] px-3 py-2.5">
          <SkeletonLine className="size-11 rounded-lg" />
          <div className="flex-1 space-y-2">
            <SkeletonLine className="h-3.5 w-40" />
            <SkeletonLine className="h-3 w-24" />
          </div>
        </div>
      </div>

      {/* AttendanceWeekPicker */}
      <div aria-hidden className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#E5E5E5] bg-white p-3 shadow-xs md:p-4">
        <SkeletonLine className="h-4 w-48" />
        <div className="flex gap-2">
          <SkeletonLine className="h-8 w-8 rounded-md" />
          <SkeletonLine className="h-8 w-20 rounded-md" />
          <SkeletonLine className="h-8 w-8 rounded-md" />
        </div>
      </div>

      <AttendanceContentSkeleton />
      <AttendanceSummarySkeleton />
    </PageContainer>
  );
}

/**
 * Sessions + sheet placeholders, for the workspace's in-page loading state.
 *
 * No summary block here: the workspace always renders `<AttendanceSummaryTable>`
 * below this, and that component draws its own skeleton. Including one here
 * would stack two summaries and add ~420px of phantom height.
 */
export function AttendanceContentSkeleton() {
  return (
    <div aria-hidden data-testid="attendance-loading-skeleton" className="grid grid-cols-1 gap-6 lg:grid-cols-4">
      <div className="flex flex-col gap-2 lg:col-span-1">
        <SkeletonLine className="mb-1 h-3.5 w-24" />
        <div className="flex flex-col gap-1.5">
          {[1, 2, 3].map((i) => (
            <div key={i} className="flex flex-col gap-2 rounded-lg border border-[#E5E5E5] bg-white p-3 shadow-2xs">
              <div className="flex items-center justify-between">
                <SkeletonLine className="h-4 w-24" />
                <SkeletonLine className="h-3.5 w-14 rounded-full" />
              </div>
              <SkeletonLine className="h-3 w-32" />
            </div>
          ))}
        </div>
      </div>

      <div className="flex flex-col gap-4 lg:col-span-3">
        <AttendanceSheetSkeleton />
      </div>
    </div>
  );
}

/** The summary table placeholder, matching the 523px loaded block. */
export function AttendanceSummarySkeleton() {
  return (
    <div aria-hidden className="min-h-[523px] rounded-lg border border-[#E5E5E5] bg-white">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#F0F0F0] px-4 py-3">
        <div className="space-y-2">
          <SkeletonLine className="h-4 w-40" />
          <SkeletonLine className="h-3 w-56" />
        </div>
        <div className="flex gap-1">
          <SkeletonLine className="h-7 w-16 rounded-md" />
          <SkeletonLine className="h-7 w-16 rounded-md" />
          <SkeletonLine className="h-7 w-16 rounded-md" />
        </div>
      </div>
      <div className="flex items-center gap-4 border-b border-[#E5E5E5] bg-[#FAFAFA] px-3 py-2.5">
        <SkeletonLine className="h-3 w-24" />
        <SkeletonLine className="h-3 flex-1" />
        <SkeletonLine className="h-3 w-16" />
      </div>
      <SkeletonRows rows={6} columns={4} />
    </div>
  );
}

/** The attendance sheet card: header row plus student rows. */
export function AttendanceSheetSkeleton() {
  return (
    <div aria-hidden className="rounded-lg border border-[#E5E5E5] bg-white p-4 shadow-xs">
      <div className="mb-4 flex items-center justify-between border-b border-[#F0F0F0] pb-3">
        <SkeletonLine className="h-4 w-48" />
        <div className="flex items-center gap-2">
          <SkeletonLine className="h-4 w-16" />
          <SkeletonLine className="h-4 w-16" />
        </div>
      </div>
      <div className="flex flex-col gap-3">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="flex items-center justify-between border-b border-[#F7F7F7] py-2">
            <div className="flex items-center gap-3">
              <SkeletonLine className="h-3.5 w-6" />
              <SkeletonLine className="h-3.5 w-20" />
              <SkeletonLine className="h-3.5 w-32" />
            </div>
            <SkeletonLine className="h-6 w-48 rounded-md" />
          </div>
        ))}
      </div>
    </div>
  );
}
