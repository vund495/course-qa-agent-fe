"use client";

import * as React from "react";
import Link from "next/link";
import { Check, ChevronRight, Users } from "lucide-react";
import { studentApi, type StudentClass } from "@/lib/student-api";
import { peekClasses } from "@/lib/class-cache";
import { useIsomorphicLayoutEffect } from "@/hooks/use-isomorphic-layout-effect";
import { useProfile } from "@/features/profile/profile-context";
import { PageContainer } from "@/components/shared/PageShell";
import { WorkspacePageHeader } from "@/components/shared/WorkspacePageHeader";
import { Reveal, SkeletonLine } from "@/components/shared/page-skeleton";
import { Modal } from "@/components/shared/Modal";
import { buildActionItems } from "@/features/teacher-home/action-items";
import { AppSelect, type AppSelectOption } from "@/components/ui/app-select";
import { ContentGapOverviewCard } from "@/components/teacher/content-gap-overview-card";
import { ClassAnalyticsCard } from "@/components/teacher/analytics/ClassAnalyticsCard";
import type { AnalyticsDays } from "@/lib/analytics-api";

/**
 * Teacher home is the "what needs me" surface, not a second copy of
 * /teacher/classes: that page owns browsing and search, this one only lists join
 * requests that are waiting for the teacher's approval.
 */
function Stat({ label, value }: { label: string; value: number | null }) {
  return (
    <div>
      <dt className="text-[12px] font-semibold uppercase tracking-wide text-[#6F6F6F]">{label}</dt>
      <dd className="mt-1 font-heading text-[26px] font-bold leading-none tracking-tight text-[#111111]">
        {value === null ? <span className="text-[#CFCFCF]">—</span> : value}
      </dd>
    </div>
  );
}

function StatsCard({
  classes,
  pending,
  onOpenPending,
}: {
  classes: number | null;
  pending: number | null;
  onOpenPending?: () => void;
}) {
  return (
    <div className="rounded-xl border border-[#DADADA] bg-white p-5 shadow-sm">
      <dl className="flex flex-wrap items-center gap-x-10 gap-y-4">
        <Stat label="Classes" value={classes} />
        <div aria-hidden className="hidden h-10 w-px bg-[#EDEDED] sm:block" />
        <button
          type="button"
          onClick={onOpenPending}
          className="group text-left transition-colors hover:opacity-85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111111]/20 rounded-md"
          title="Open pending requests"
        >
          <dt className="text-[12px] font-semibold uppercase tracking-wide text-[#6F6F6F] group-hover:text-[#111111] flex items-center gap-1.5 cursor-pointer">
            Pending requests
            <ChevronRight className="h-3.5 w-3.5 text-[#AFAFAF] group-hover:text-[#111111] transition-transform group-hover:translate-x-0.5" />
          </dt>
          <dd className="mt-1 font-heading text-[26px] font-bold leading-none tracking-tight text-[#111111] cursor-pointer">
            {pending === null ? <span className="text-[#CFCFCF]">—</span> : pending}
          </dd>
        </button>
      </dl>
    </div>
  );
}

function StatsSkeleton() {
  return (
    <div aria-hidden className="rounded-xl border border-[#DADADA] bg-white p-5 shadow-sm">
      <div className="flex items-center gap-10">
        {[0, 1].map((i) => (
          <div key={i}>
            <SkeletonLine className="h-3 w-24" />
            <SkeletonLine className="mt-2 h-6 w-8" />
          </div>
        ))}
      </div>
    </div>
  );
}



export default function TeacherHomePage() {
  const { profile } = useProfile();
  const [classes, setClasses] = React.useState<StudentClass[] | null>(null);
  const [pending, setPending] = React.useState<Record<string, number | null> | null>(null);
  const [pendingModalOpen, setPendingModalOpen] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [activeClassId, setActiveClassId] = React.useState<string>("");
  const [windowDays, setWindowDays] = React.useState<AnalyticsDays>(30);

  // Seed the class list from the session cache so the header and the class count
  // paint with real numbers on the first frame after a reload (no placeholder swap).
  useIsomorphicLayoutEffect(() => {
    const cached = peekClasses();
    if (cached) setClasses((current) => current ?? cached);
  }, []);

  const load = React.useCallback(async () => {
    try {
      setError(null);
      const list = await studentApi.classes();
      setClasses(list);

      const counts = await Promise.all(
        list.map(async (cls) => {
          const count = await studentApi
            .pendingRequests(cls.id)
            .then((rows) => rows.length)
            .catch(() => null);
          return [cls.id, count] as const;
        }),
      );
      setPending(Object.fromEntries(counts));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load your workspace");
    }
  }, []);

  React.useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- mount-time fetch; load() only sets state after awaits.
    void load();
  }, [load]);

  // One class picker drives both the analytics card and the content-gap card.
  // Fall back to the first class until the teacher chooses one.
  const activeClass = React.useMemo(
    () => classes?.find((c) => c.id === activeClassId) ?? classes?.[0] ?? null,
    [classes, activeClassId],
  );
  const classOptions: AppSelectOption[] = React.useMemo(
    () => (classes ?? []).map((c) => ({ value: c.id, label: c.name, description: c.code })),
    [classes],
  );

  const name = profile?.username?.trim();
  const items = React.useMemo(
    () => (classes && pending ? buildActionItems(classes, pending) : []),
    [classes, pending],
  );
  const pendingTotal = React.useMemo(() => {
    if (!pending) return null;
    return Object.values(pending).reduce<number>((sum, count) => sum + (count ?? 0), 0);
  }, [pending]);

  return (
    <PageContainer className="space-y-8">
      <WorkspacePageHeader
        title={name ? `Welcome back, ${name}` : "Welcome back"}
        subtitle="Here is what is waiting on you today."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setPendingModalOpen(true)}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-[var(--brand-line)] bg-white px-3 py-2 text-[13px] font-semibold text-[var(--brand-ink)] transition-colors hover:bg-[var(--brand-soft)]"
            >
              <Users className="h-3.5 w-3.5 text-[#6F6F6F]" />
              Pending requests
              {pendingTotal !== null && pendingTotal > 0 && (
                <span className="ml-1 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[#111111] px-1.5 text-[11px] font-bold text-white">
                  {pendingTotal}
                </span>
              )}
            </button>
            {classes && classes.length > 0 && (
              <Link
                href="/teacher/classes"
                className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[var(--brand-line)] bg-white px-3 py-2 text-[13px] font-semibold text-[var(--brand-ink)] transition-colors hover:bg-[var(--brand-soft)]"
              >
                All classes ({classes.length}) <ChevronRight className="h-3 w-3" />
              </Link>
            )}
          </div>
        }
      />

      {error ? (
        <div className="rounded-xl border border-[#CFCFCF] bg-white p-6 text-center text-[13px]">
          <p className="text-[#9D4C38]">{error}</p>
          <button onClick={() => void load()} className="mt-2 font-semibold text-[#111111] hover:underline">
            Retry
          </button>
        </div>
      ) : (
        <>
          {classes === null ? (
            <StatsSkeleton />
          ) : (
            <Reveal>
              <StatsCard
                classes={classes.length}
                pending={pendingTotal}
                onOpenPending={() => setPendingModalOpen(true)}
              />
            </Reveal>
          )}

          {activeClass && (
            <section className="space-y-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="text-[17px] font-heading font-bold text-[#111111]">Analytics</h2>
                  <p className="text-[12px] text-[#5A5A5A]">
                    Class and time range apply to both Analytics and Content gap below.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <AppSelect
                    value={activeClass.id}
                    onValueChange={setActiveClassId}
                    options={classOptions}
                    placeholder="Select a class"
                    aria-label="Select class for analytics and content gap"
                    triggerClassName="sm:w-[280px]"
                  />
                  <div
                    role="group"
                    aria-label="Time range for analytics and content gap"
                    className="inline-flex overflow-hidden rounded-md border border-[#DADADA] bg-white"
                  >
                    {([7, 30, 90] as AnalyticsDays[]).map((d) => (
                      <button
                        key={d}
                        type="button"
                        aria-pressed={windowDays === d}
                        onClick={() => setWindowDays(d)}
                        className={`px-3 py-1.5 text-[12px] transition-colors ${
                          windowDays === d
                            ? "bg-[#111111] font-semibold text-white"
                            : "text-[#5A5A5A] hover:bg-[#F5F5F5]"
                        }`}
                      >
                        {d}d
                      </button>
                    ))}
                  </div>
                </div>
              </div>
              <Reveal>
                <ClassAnalyticsCard
                  key={activeClass.id}
                  classId={activeClass.id}
                  days={windowDays}
                  onDaysChange={setWindowDays}
                  hideTimeRange
                />
              </Reveal>
            </section>
          )}

          {activeClass && (
            <section className="space-y-4">
              <h2 className="text-[17px] font-heading font-bold text-[#111111]">Content gap</h2>
              <Reveal>
                <ContentGapOverviewCard
                  key={activeClass.id}
                  classId={activeClass.id}
                  courseName={activeClass.name}
                  days={windowDays}
                  onDaysChange={setWindowDays}
                  hideTimeRange
                />
              </Reveal>
            </section>
          )}
        </>
      )}

      <Modal
        isOpen={pendingModalOpen}
        onClose={() => setPendingModalOpen(false)}
        title="Waiting for your approval"
        subtitle="Join requests waiting for your review."
        widthClass="max-w-lg"
      >
        {items.length === 0 ? (
          <div className="py-6 text-center">
            <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-[#F7F7F7]">
              <Check className="h-5 w-5 text-[#111111]" />
            </div>
            <p className="mt-4 text-[14px] font-semibold text-[#111111]">No join requests waiting</p>
            <p className="mt-1 text-[13px] text-[#5A5A5A]">
              Students who ask to join one of your classes show up here for approval.
            </p>
            <Link
              href="/teacher/classes"
              onClick={() => setPendingModalOpen(false)}
              className="mt-4 inline-flex items-center gap-1 text-[13px] font-semibold text-[#111111] hover:underline"
            >
              Browse your classes <ChevronRight className="h-3 w-3" />
            </Link>
          </div>
        ) : (
          <ul className="divide-y divide-[#EDEDED] overflow-hidden rounded-xl border border-[#DADADA] bg-white">
            {items.map((item) => (
              <li key={item.key}>
                <Link
                  href={item.href}
                  onClick={() => setPendingModalOpen(false)}
                  className="flex items-center gap-4 p-4 transition-colors hover:bg-[#FAFAFA] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#111111]/20"
                >
                  <span
                    aria-hidden
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#F7F7F7]"
                  >
                    <Users className="h-4 w-4 text-[#111111]" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[14.5px] font-semibold text-[#111111]">{item.title}</span>
                    <span className="mt-0.5 block truncate text-[12.5px] text-[#5A5A5A]">
                      {item.detail}
                    </span>
                  </span>
                  <ChevronRight className="h-4 w-4 shrink-0 text-[#CFCFCF]" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Modal>
    </PageContainer>
  );
}
