"use client";

import * as React from "react";
import { AlertCircle, ChevronDown, Loader2, RefreshCw } from "lucide-react";
import {
  canonicalLevel,
  isAchievedLevel,
  levelBadgeClass,
  skillLevelLabel,
  skillProfileApi,
  type StudentAchievement,
} from "@/lib/skill-profile-api";

const CARD_CLASSES = "rounded-lg border border-[#DADADA] bg-white shadow-sm";

function formatDateTime(value: string | null): string | null {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function evidenceDetail(skill: StudentAchievement): {
  classLabel: string;
  quizLabel: string;
  timeLabel: string;
  scoreLabel: string;
} {
  const evidence = skill.evidence;
  const classLabel = evidence?.class_name
    ? `${evidence.class_name}${evidence.class_code ? ` (${evidence.class_code})` : ""}`
    : "Unavailable";
  const quizLabel = evidence?.quiz_title ?? "Unavailable";
  const timeLabel = formatDateTime(skill.attained_at) ?? "Unavailable";
  const scoreLabel =
    evidence?.score != null && evidence?.max_score != null
      ? `${evidence.score}/${evidence.max_score}${
          evidence.percentage != null ? ` (${evidence.percentage}%)` : ""
        }`
      : "Unavailable";
  return { classLabel, quizLabel, timeLabel, scoreLabel };
}

function LevelBadge({ level }: { level: string | null }) {
  return (
    <span
      className={`inline-flex w-fit shrink-0 items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${levelBadgeClass(level)}`}
    >
      {skillLevelLabel(level)}
    </span>
  );
}

/**
 * AI-205: compact student achievement list.
 *
 * The overview intentionally shows only the attained skill name + level. Class,
 * quiz, time and the evidence score stay behind an accessible disclosure row.
 */
export function StudentSkillsSection() {
  const [achievements, setAchievements] = React.useState<StudentAchievement[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [reloadToken, setReloadToken] = React.useState(0);
  const [openIds, setOpenIds] = React.useState<Set<string>>(new Set());

  React.useEffect(() => {
    let cancelled = false;
    skillProfileApi
      .myAchievements()
      .then((payload) => {
        if (cancelled) return;
        setAchievements(
          payload.skills.filter((skill) => isAchievedLevel(skill.level)),
        );
        setError(null);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(
          err instanceof Error ? err.message : "Failed to load your skills.",
        );
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [reloadToken]);

  const retry = () => {
    setLoading(true);
    setError(null);
    setReloadToken((value) => value + 1);
  };

  const toggle = (skillId: string) => {
    setOpenIds((current) => {
      const next = new Set(current);
      if (next.has(skillId)) {
        next.delete(skillId);
      } else {
        next.add(skillId);
      }
      return next;
    });
  };

  if (loading) {
    return (
      <section
        className={`${CARD_CLASSES} flex items-center gap-3 p-6`}
        aria-busy="true"
        aria-live="polite"
      >
        <Loader2 className="h-4 w-4 animate-spin text-[#5A5A5A]" aria-hidden="true" />
        <span className="text-[13px] text-[#5A5A5A]">Loading your skills…</span>
      </section>
    );
  }

  if (error) {
    return (
      <section className={`${CARD_CLASSES} p-6`} aria-live="polite">
        <div className="flex items-start gap-3">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#C4644C]" aria-hidden="true" />
          <div>
            <h3 className="text-[15px] font-semibold text-[#111111]">
              Skills unavailable
            </h3>
            <p className="mt-1 text-[13px] text-[#5A5A5A]">{error}</p>
            <button
              type="button"
              onClick={retry}
              className="mt-4 inline-flex items-center gap-2 rounded-lg border border-[#DADADA] bg-white px-4 py-2 text-[13px] font-semibold text-[#111111] shadow-sm transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111111]/40"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              Retry
            </button>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className={`${CARD_CLASSES} p-6`} aria-labelledby="profile-achievements-heading">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3
          id="profile-achievements-heading"
          className="text-[15px] font-semibold text-[#111111]"
        >
          Achievements
        </h3>
        <span className="text-[12.5px] text-[#5A5A5A]">
          {achievements.length} skill{achievements.length === 1 ? "" : "s"} attained
        </span>
      </div>
      <p className="mt-1 text-[13px] text-[#5A5A5A]">
        Select a skill to see where and when it was attained.
      </p>

      {achievements.length === 0 ? (
        <p className="mt-4 rounded-lg border border-dashed border-[#DADADA] px-4 py-6 text-center text-[13px] text-[#5A5A5A]">
          No skill attained yet. Finish a quiz to build your profile.
        </p>
      ) : (
        <ul className="mt-4 divide-y divide-[#EDEDED] rounded-lg border border-[#EDEDED]">
          {achievements.map((skill) => {
            const open = openIds.has(skill.skill_id);
            const detailId = `achievement-detail-${skill.skill_id}`;
            const detail = evidenceDetail(skill);
            const level = canonicalLevel(skill.level);
            return (
              <li key={skill.skill_id}>
                <button
                  type="button"
                  aria-expanded={open}
                  aria-controls={detailId}
                  onClick={() => toggle(skill.skill_id)}
                  onKeyDown={(event) => {
                    if (event.key === "Escape" && open) {
                      event.preventDefault();
                      toggle(skill.skill_id);
                    }
                  }}
                  className="flex w-full items-center gap-3 px-5 py-3.5 text-left transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#111111]/30"
                >
                  <span className="min-w-0 flex-1 truncate text-[13.5px] font-semibold text-[#111111]">
                    {skill.name}
                  </span>
                  <LevelBadge level={level} />
                  <ChevronDown
                    className={`h-4 w-4 shrink-0 text-[#6F6F6F] transition-transform ${open ? "rotate-180" : ""}`}
                    aria-hidden="true"
                  />
                </button>
                {open && (
                  <div
                    id={detailId}
                    role="region"
                    aria-label={`Details for ${skill.name}`}
                    className="border-t border-[#EDEDED] bg-[#FAFAFA] px-5 py-4"
                  >
                    <dl className="grid gap-2 text-[12.5px] sm:grid-cols-[7.5rem_1fr]">
                      <dt className="font-medium text-[#5A5A5A]">Class</dt>
                      <dd className="text-[#111111]">{detail.classLabel}</dd>
                      <dt className="font-medium text-[#5A5A5A]">Quiz</dt>
                      <dd className="text-[#111111]">{detail.quizLabel}</dd>
                      <dt className="font-medium text-[#5A5A5A]">Attained</dt>
                      <dd className="text-[#111111]">{detail.timeLabel}</dd>
                      <dt className="font-medium text-[#5A5A5A]">Score</dt>
                      <dd className="text-[#111111]">{detail.scoreLabel}</dd>
                    </dl>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

/** Student-only gate used by the shared Account page. */
export function ProfileSkillsSlot({ role }: { role: string }) {
  return role === "student" ? <StudentSkillsSection /> : null;
}
