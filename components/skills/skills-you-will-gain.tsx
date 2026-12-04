"use client";

import * as React from "react";
import { AlertCircle, Award, RefreshCw } from "lucide-react";

const GROUP_ACCENTS = [
  {
    iconBox: "bg-blue-50 text-blue-600 border-blue-200/80",
    cardAccent: "border-l-blue-500/80 hover:border-blue-300",
  },
  {
    iconBox: "bg-teal-50 text-teal-600 border-teal-200/80",
    cardAccent: "border-l-teal-500/80 hover:border-teal-300",
  },
  {
    iconBox: "bg-violet-50 text-violet-600 border-violet-200/80",
    cardAccent: "border-l-violet-500/80 hover:border-violet-300",
  },
  {
    iconBox: "bg-amber-50 text-amber-600 border-amber-200/80",
    cardAccent: "border-l-amber-500/80 hover:border-amber-300",
  },
  {
    iconBox: "bg-emerald-50 text-emerald-600 border-emerald-200/80",
    cardAccent: "border-l-emerald-500/80 hover:border-emerald-300",
  },
] as const;
import {
  skillProfileApi,
  type StudentClassSkill,
} from "@/lib/skill-profile-api";

interface SkillsYouWillGainProps {
  classId: string;
}

type LoadState =
  | { kind: "loading" }
  | { kind: "error"; message: string }
  | { kind: "ready"; skills: StudentClassSkill[] };

/**
 * AI-209: the "Skills you will gain" block on the student syllabus page.
 *
 * The endpoint returns every class the caller is enrolled in, so this component
 * filters to the class it was mounted for. A class with no assigned skill is a
 * normal state, not an error — and so is a class the student is not enrolled in,
 * which simply does not appear in the payload.
 */
export function SkillsYouWillGain({ classId }: SkillsYouWillGainProps) {
  const [state, setState] = React.useState<LoadState>({ kind: "loading" });
  const [attempt, setAttempt] = React.useState(0);

  React.useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const payload = await skillProfileApi.myClasses();
        if (cancelled) return;
        const mine = payload.classes.find((c) => c.class_id === classId);
        setState({ kind: "ready", skills: mine?.skills ?? [] });
      } catch (err) {
        if (cancelled) return;
        setState({
          kind: "error",
          message: err instanceof Error ? err.message : "Failed to load skills.",
        });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [classId, attempt]);

  const grouped = React.useMemo(() => {
    if (state.kind !== "ready") return [];
    const map = new Map<string, StudentClassSkill[]>();
    for (const skill of state.skills) {
      const key = skill.group_name ?? "Other";
      const bucket = map.get(key);
      if (bucket) bucket.push(skill);
      else map.set(key, [skill]);
    }
    return [...map.entries()];
  }, [state]);

  const count = state.kind === "ready" ? state.skills.length : 0;

  return (
    <section
      className="mt-8 pb-8"
      aria-labelledby="skills-you-will-gain-heading"
    >
      <div className="space-y-5 rounded-lg border border-[#DADADA] bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EDEDED] pb-4">
          <div>
            <h3
              id="skills-you-will-gain-heading"
              className="text-[14px] font-bold text-[#111111]"
            >
              Skills you will gain
            </h3>
            <p className="mt-0.5 text-[13px] text-[#5A5A5A]">
              Core competencies this course prepares you to demonstrate.
            </p>
          </div>
          {state.kind === "ready" && count > 0 ? (
            <span className="inline-flex items-center rounded-full border border-[#E2E2E2] bg-[#F7F7F7] px-3 py-1 text-[12px] font-semibold text-[#111111]">
              {count} skill{count === 1 ? "" : "s"}
            </span>
          ) : null}
        </div>

        {state.kind === "loading" ? (
          <p
            className="rounded-lg border border-[#EAEAEA] bg-[#FAFAFA] px-4 py-6 text-center text-[13px] text-[#5A5A5A]"
            aria-busy="true"
            aria-live="polite"
          >
            Loading skills.
          </p>
        ) : state.kind === "error" ? (
          <div
            className="rounded-lg border border-[#DFB2A6] bg-[#F7F7F7] p-6 text-center text-[13px]"
            aria-live="polite"
          >
            <div className="flex items-start justify-center gap-2">
              <AlertCircle
                className="mt-0.5 h-4 w-4 shrink-0 text-[#9D4C38]"
                aria-hidden="true"
              />
              <p className="text-[#9D4C38]">{state.message}</p>
            </div>
            <button
              type="button"
              onClick={() => setAttempt((n) => n + 1)}
              className="mt-3 inline-flex items-center gap-2 rounded-lg border border-[#DADADA] bg-white px-4 py-2 text-[13px] font-semibold text-[#111111] shadow-sm transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111111]/40"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              Retry
            </button>
          </div>
        ) : count === 0 ? (
          <p className="rounded-lg border border-dashed border-[#DADADA] bg-[#FAFAFA] px-4 py-6 text-center text-[13px] text-[#5A5A5A]">
            No skills have been assigned to this class yet.
          </p>
        ) : (
          <div className="space-y-5">
            {grouped.map(([groupName, skills], groupIndex) => {
              const accent = GROUP_ACCENTS[groupIndex % GROUP_ACCENTS.length];
              return (
                <div key={groupName} className="space-y-2.5">
                  <h4 className="text-[11px] font-bold uppercase tracking-wider text-[#6F6F6F]">
                    {groupName}
                  </h4>
                  <div
                    className={
                      skills.length === 1
                        ? "grid grid-cols-1 gap-3"
                        : "grid grid-cols-1 gap-3 md:grid-cols-2"
                    }
                  >
                    {skills.map((skill) => (
                      <article
                        key={skill.skill_id}
                        className={`rounded-lg border border-[#E5E5E5] border-l-[3px] bg-[#FAFAFA] p-4 transition-colors hover:bg-white ${accent.cardAccent}`}
                      >
                        <div className="flex items-start gap-3">
                          <span
                            className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-md border ${accent.iconBox}`}
                            aria-hidden="true"
                          >
                            <Award className="h-3.5 w-3.5" />
                          </span>
                          <div className="min-w-0 flex-1">
                            <h5 className="text-[13.5px] font-semibold leading-snug text-[#111111]">
                              {skill.name}
                            </h5>
                            {skill.description ? (
                              <p className="mt-1.5 line-clamp-2 text-[12.5px] leading-relaxed text-[#5A5A5A]">
                                {skill.description}
                              </p>
                            ) : null}
                          </div>
                        </div>
                      </article>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
