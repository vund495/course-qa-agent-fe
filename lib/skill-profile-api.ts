/**
 * AI-205 student skill profile and teacher matrix API.
 *
 * Achievements are persisted by grading (one row per student/skill, highest
 * level). This client never recomputes levels; it only reads the API.
 */
import { apiFetch } from "@/lib/admin-api";

export type SkillLevel =
  | "NO_EXPERIENCE"
  | "BASIC"
  | "INTERMEDIATE"
  | "ADVANCED"
  | "EXPERT";

export type AttainmentStatus = "NOT_ASSESSED" | "NOT_ATTAINED" | "ATTAINED";

export type AttainmentEvidence = {
  class_id: string | null;
  class_code: string | null;
  class_name: string | null;
  quiz_title: string | null;
  score: number | null;
  max_score: number | null;
  percentage: number | null;
};

export type StudentAchievement = {
  skill_id: string;
  code: string;
  name: string;
  group_name: string | null;
  level: SkillLevel;
  attained_at: string;
  evidence: AttainmentEvidence | null;
};

export type StudentAchievements = {
  skills: StudentAchievement[];
};

export type StudentClassSkill = {
  skill_id: string;
  code: string;
  name: string;
  group_name: string | null;
  description: string | null;
  assessed: boolean;
  status: AttainmentStatus;
  level: SkillLevel | null;
  attained_at: string | null;
};

export type StudentClassSkills = {
  class_id: string;
  class_code: string;
  class_name: string;
  semester: string;
  academic_year: string;
  skills: StudentClassSkill[];
};

export type StudentClassSkillClasses = {
  classes: StudentClassSkills[];
};

export type ClassMatrixSkill = {
  skill_id: string;
  code: string;
  name: string;
  group_name: string | null;
};

export type ClassMatrixStudent = {
  student_id: string;
  student_code: string | null;
  full_name: string;
};

export type ClassMatrixCell = {
  skill_id: string;
  status: AttainmentStatus;
  level: SkillLevel | null;
};

export type ClassMatrixRow = {
  student_id: string;
  levels: ClassMatrixCell[];
};

export type ClassSkillMatrix = {
  class_id: string;
  class_code: string;
  class_name: string;
  skills: ClassMatrixSkill[];
  students: ClassMatrixStudent[];
  rows: ClassMatrixRow[];
  page: number;
  page_size: number;
  total_students: number;
};

export const LEVEL_ORDER: SkillLevel[] = [
  "NO_EXPERIENCE",
  "BASIC",
  "INTERMEDIATE",
  "ADVANCED",
  "EXPERT",
];

const CANONICAL_LEVEL: Record<string, SkillLevel> = {
  NO_EXPERIENCE: "NO_EXPERIENCE",
  NOVICE: "NO_EXPERIENCE",
  REMEMBER: "NO_EXPERIENCE",
  BASIC: "BASIC",
  BEGINNER: "BASIC",
  UNDERSTAND: "BASIC",
  INTERMEDIATE: "INTERMEDIATE",
  COMPETENT: "INTERMEDIATE",
  APPLY: "INTERMEDIATE",
  ADVANCED: "ADVANCED",
  PROFICIENT: "ADVANCED",
  ANALYZE: "ADVANCED",
  EXPERT: "EXPERT",
  MASTER: "EXPERT",
};

const LEVEL_LABELS: Record<SkillLevel, string> = {
  NO_EXPERIENCE: "No Experience",
  BASIC: "Basic",
  INTERMEDIATE: "Intermediate",
  ADVANCED: "Advanced",
  EXPERT: "Expert",
};

export function canonicalLevel(level: string | null | undefined): SkillLevel | null {
  if (!level) return null;
  const key = level.toUpperCase();
  if (key === "NONE") return null;
  return CANONICAL_LEVEL[key] ?? null;
}

/** NO_EXPERIENCE is an assessed level; null/NONE is not an achievement. */
export function isAchievedLevel(level: string | null | undefined): boolean {
  return canonicalLevel(level) !== null;
}

export function highestLevel(
  levels: (string | null | undefined)[],
): SkillLevel | null {
  let best: SkillLevel | null = null;
  for (const raw of levels) {
    const level = canonicalLevel(raw);
    if (level === null) continue;
    if (best === null || LEVEL_ORDER.indexOf(level) > LEVEL_ORDER.indexOf(best)) {
      best = level;
    }
  }
  return best;
}

export function skillLevelLabel(level: string | null | undefined): string {
  const canonical = canonicalLevel(level);
  return canonical ? LEVEL_LABELS[canonical] : "Not assessed";
}

export function levelBadgeClass(level: string | null | undefined): string {
  const canonical = canonicalLevel(level);
  switch (canonical) {
    case "EXPERT":
      return "border-purple-200 bg-purple-50 text-purple-700";
    case "ADVANCED":
      return "border-teal-200 bg-teal-50 text-teal-800";
    case "INTERMEDIATE":
      return "border-emerald-200 bg-emerald-50 text-emerald-700";
    case "BASIC":
      return "border-blue-200 bg-blue-50 text-blue-700";
    case "NO_EXPERIENCE":
      return "border-slate-300 bg-slate-100 text-slate-800";
    default:
      return "border-slate-200 bg-slate-50 text-slate-500";
  }
}

/** Distinguishes never assessed, assessed-but-not-attained, and attained. */
export function attainmentStatusLabel(
  status: AttainmentStatus,
  level: string | null | undefined,
): string {
  if (status === "ATTAINED") return skillLevelLabel(level);
  if (status === "NOT_ATTAINED") return "Not yet attained";
  return "Not assessed";
}

export function statusBadgeClass(
  status: AttainmentStatus,
  level: string | null | undefined,
): string {
  if (status === "ATTAINED") return levelBadgeClass(level);
  if (status === "NOT_ATTAINED") {
    return "border-amber-200 bg-amber-50 text-amber-800";
  }
  return "border-slate-200 bg-slate-50 text-slate-500";
}

/** Only assessed class skills count as achievements; unassessed rows never do. */
export function achievedClassSkills(
  classes: StudentClassSkills[],
): StudentClassSkill[] {
  return classes.flatMap((clazz) =>
    clazz.skills.filter(
      (skill) =>
        skill.status === "ATTAINED" && isAchievedLevel(skill.level),
    ),
  );
}

export const skillProfileApi = {
  myAchievements: () =>
    apiFetch<StudentAchievements>("/api/skills/me/achievements"),
  myClasses: () => apiFetch<StudentClassSkillClasses>("/api/skills/me/classes"),
  classMatrix: (classId: string, page = 1, pageSize = 25) =>
    apiFetch<ClassSkillMatrix>(
      `/api/skills/classes/${classId}/matrix?page=${page}&page_size=${pageSize}`,
    ),
};
