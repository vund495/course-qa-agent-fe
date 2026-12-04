"use client";

import * as React from "react";
import { analyticsApi, type AnalyticsDays, type ClassAnalytics } from "@/lib/analytics-api";
import { bucketSeries } from "@/lib/analytics-transform";
import { LineChart } from "@/components/teacher/analytics/LineChart";
import { DonutChart } from "@/components/teacher/analytics/DonutChart";

const WINDOWS: { days: AnalyticsDays; label: string }[] = [
  { days: 7, label: "7d" },
  { days: 30, label: "30d" },
  { days: 90, label: "90d" },
];

/** One completed request, tagged with the key it answered. */
type LoadResult = {
  key: string;
  data: ClassAnalytics | null;
  error: string | null;
};

function SkeletonCard() {
  return (
    <section className="rounded-lg border border-[#DADADA] bg-white p-5">
      <div className="h-4 w-40 animate-pulse rounded bg-[#EDEDED]" />
      <div className="mt-2 h-3 w-64 animate-pulse rounded bg-[#EDEDED]" />
      <div className="mt-4 grid gap-6 lg:grid-cols-3">
        <div className="h-[220px] animate-pulse rounded bg-[#F5F5F5] lg:col-span-2" />
        <div className="h-[220px] animate-pulse rounded bg-[#F5F5F5]" />
      </div>
    </section>
  );
}

function StatRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3 text-[13px]">
      <span className="text-[#5A5A5A]">{label}</span>
      <span className="tabular-nums font-medium text-[#111111]">{value}</span>
    </div>
  );
}

interface ClassAnalyticsCardProps {
  classId: string;
  days?: AnalyticsDays;
  onDaysChange?: (days: AnalyticsDays) => void;
  hideTimeRange?: boolean;
}

/**
 * Q&A activity for one class: daily volume plus answer quality.
 *
 * Lives on the teacher home page, where a single class picker drives both this
 * card and the content-gap card below it. The class is a prop rather than a
 * route param so the card can be dropped anywhere without owning a URL.
 */
export function ClassAnalyticsCard({
  classId,
  days: controlledDays,
  onDaysChange,
  hideTimeRange = false,
}: ClassAnalyticsCardProps) {
  const [internalDays, setInternalDays] = React.useState<AnalyticsDays>(30);
  const days = controlledDays ?? internalDays;
  const setDays = React.useCallback(
    (next: AnalyticsDays) => {
      if (onDaysChange) {
        onDaysChange(next);
      } else {
        setInternalDays(next);
      }
    },
    [onDaysChange],
  );
  // Bumped by the Retry button so the effect re-runs even when `days` is unchanged.
  const [attempt, setAttempt] = React.useState(0);
  const [result, setResult] = React.useState<LoadResult | null>(null);

  // `loading` is derived, not stored: a result that answers a different key is
  // stale, so the card shows a skeleton until the matching response lands.
  const requestKey = `${classId}:${days}:${attempt}`;
  const loading = result?.key !== requestKey;
  const data = loading ? null : result.data;
  const error = loading ? null : result.error;

  React.useEffect(() => {
    let cancelled = false;
    const key = `${classId}:${days}:${attempt}`;

    analyticsApi
      .getClassAnalytics(classId, days)
      .then((payload) => {
        if (!cancelled) setResult({ key, data: payload, error: null });
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setResult({
            key,
            data: null,
            error: err instanceof Error ? err.message : "Failed to load analytics.",
          });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [classId, days, attempt]);

  const points = React.useMemo(
    () => (data ? bucketSeries(data.questions_over_time.points) : []),
    [data],
  );

  return (
    <div className="flex flex-col gap-4">
      {!hideTimeRange && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-[12px] text-[#5A5A5A]">
            Aggregated from this class&apos; Q&amp;A activity.
          </p>

          <div
            role="group"
            aria-label="Time range"
            className="inline-flex overflow-hidden rounded-md border border-[#DADADA] bg-white"
          >
            {WINDOWS.map((option) => (
              <button
                key={option.days}
                type="button"
                aria-pressed={days === option.days}
                onClick={() => setDays(option.days)}
                className={`px-3 py-1.5 text-[12px] transition-colors ${
                  days === option.days
                    ? "bg-[#111111] font-semibold text-white"
                    : "text-[#5A5A5A] hover:bg-[#F5F5F5]"
                }`}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {loading ? (
        <SkeletonCard />
      ) : error ? (
        <div className="rounded-lg border border-[#DFB2A6] bg-[#F7F7F7] p-6 text-center text-[13px]">
          <p className="text-[#9D4C38]">{error}</p>
          <button
            type="button"
            onClick={() => setAttempt((current) => current + 1)}
            className="mt-2 font-semibold text-[#111111] hover:underline"
          >
            Retry
          </button>
        </div>
      ) : data && data.is_empty ? (
        <div className="rounded-lg border border-[#DADADA] bg-white px-4 py-10 text-center">
          <p className="text-[13px] text-[#5A5A5A]">
            No activity in this class in the last {days} days.
          </p>
          <p className="mt-1 text-[12px] text-[#5A5A5A]">
            Try a wider time range to see older data.
          </p>
        </div>
      ) : data ? (
        <section className="rounded-lg border border-[#DADADA] bg-white p-5">
          <h3 className="text-[15px] font-semibold text-[#111111]">Questions over time</h3>
          <p className="mt-0.5 text-[12px] text-[#5A5A5A]">
            Daily volume and answer quality over the last {days} days.
          </p>

          <div className="mt-4 grid gap-6 lg:grid-cols-3 lg:items-center">
            <div className="lg:col-span-2">
              <LineChart
                points={points}
                height={280}
                ariaLabel={`Questions over time in the last ${days} days`}
              />
            </div>

            <aside className="flex flex-col gap-4 border-t border-[#EDEDED] pt-4 lg:border-l lg:border-t-0 lg:pl-6 lg:pt-0">
              <div className="flex flex-col gap-1.5">
                <StatRow label="Questions" value={String(data.totals.questions)} />
                <StatRow label="Answers" value={String(data.totals.answers)} />
                <StatRow
                  label="Active students"
                  value={`${data.totals.distinct_students}/${data.totals.enrolled_students}`}
                />
              </div>

              <div className="border-t border-[#EDEDED] pt-4">
                <h4 className="mb-3 text-[12px] font-semibold uppercase tracking-wide text-[#5A5A5A]">
                  Answer quality
                </h4>
                <DonutChart
                  quality={data.answer_quality}
                  ariaLabel={`Answer quality in the last ${days} days`}
                />
              </div>
            </aside>
          </div>
        </section>
      ) : null}
    </div>
  );
}
