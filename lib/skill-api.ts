import { AUTH_TOKEN_KEY } from "@/components/ui/nav-config";
import { sessionExpiredError } from "@/lib/session-expired";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

export type SkillLevel =
  | "NO_EXPERIENCE"
  | "BASIC"
  | "INTERMEDIATE"
  | "ADVANCED"
  | "EXPERT"
  | "NOVICE"
  | "BEGINNER"
  | "COMPETENT"
  | "PROFICIENT"
  | "MASTER";

export interface SkillDepthLevel {
  levelIndex: number;
  key: SkillLevel;
  name: string;
  title: string;
  sub: string;
  desc: string;
  color: string;
  badgeBg: string;
  accentBorder: string;
  accentBg: string;
  sliderColor: string;
}

export const SKILL_DEPTH_LEVELS: SkillDepthLevel[] = [
  {
    levelIndex: 0,
    key: "NO_EXPERIENCE",
    name: "Level 0",
    title: "No Experience",
    sub: "Recall & Foundational Syntax",
    desc: "Completely new to the competency; evaluates syntax recognition, basic terminology, and recall.",
    color: "text-slate-700",
    badgeBg: "bg-slate-100 text-slate-700 border-slate-300",
    accentBorder: "border-slate-300",
    accentBg: "bg-slate-50",
    sliderColor: "accent-slate-700",
  },
  {
    levelIndex: 1,
    key: "BASIC",
    name: "Level 1",
    title: "Basic",
    sub: "Core Concepts & Guided Steps",
    desc: "Follows guided rules and templates; demonstrates clear understanding of core concepts and standard patterns.",
    color: "text-sky-700",
    badgeBg: "bg-sky-50 text-sky-700 border-sky-200",
    accentBorder: "border-sky-300",
    accentBg: "bg-sky-50/50",
    sliderColor: "accent-sky-600",
  },
  {
    levelIndex: 2,
    key: "INTERMEDIATE",
    name: "Level 2",
    title: "Intermediate",
    sub: "Standard Problem-Solving & Implementation",
    desc: "Independently applies concepts to build functional code, implement standard workflows, and troubleshoot common issues.",
    color: "text-emerald-700",
    badgeBg: "bg-emerald-50 text-emerald-700 border-emerald-200",
    accentBorder: "border-emerald-300",
    accentBg: "bg-emerald-50/50",
    sliderColor: "accent-emerald-600",
  },
  {
    levelIndex: 3,
    key: "ADVANCED",
    name: "Level 3",
    title: "Advanced",
    sub: "Complex Architecture & Optimization",
    desc: "Analyzes system design trade-offs, optimizes runtime and memory performance, and handles intricate requirements.",
    color: "text-amber-700",
    badgeBg: "bg-amber-50 text-amber-700 border-amber-200",
    accentBorder: "border-amber-300",
    accentBg: "bg-amber-50/50",
    sliderColor: "accent-amber-600",
  },
  {
    levelIndex: 4,
    key: "EXPERT",
    name: "Level 4",
    title: "Expert",
    sub: "Authoritative Mastery & Edge Cases",
    desc: "Exhibits deep intuitive mastery, diagnoses subtle edge cases and race conditions, and designs resilient architectures.",
    color: "text-purple-700",
    badgeBg: "bg-purple-50 text-purple-700 border-purple-200",
    accentBorder: "border-purple-300",
    accentBg: "bg-purple-50/50",
    sliderColor: "accent-purple-600",
  },
];

export type SkillLevelRubric = {
  id: string;
  skill_id: string;
  level: SkillLevel;
  description: string;
  threshold_pct: number;
  created_at: string;
  updated_at: string;
};

export type SkillGroup = {
  id: string;
  code: string;
  name: string;
  description: string | null;
  skills_count: number;
  created_at: string;
  updated_at: string;
};

export type SkillCourse = {
  class_id: string;
  class_code: string;
  class_name: string;
  trainer_name?: string | null;
  semester?: string | null;
  academic_year?: string | null;
  assigned_at?: string | null;
};

export type Skill = {
  id: string;
  display_id?: string | null;
  group_id: string | null;
  group_name?: string | null;
  code: string;
  name: string;
  domain?: string;
  sub_domain?: string;
  skill_family?: string;
  classification?: string;
  category: string;
  description: string | null;
  created_at: string;
  updated_at: string;
  is_starred?: boolean;
  rubrics: SkillLevelRubric[];
  courses?: SkillCourse[];
};

export type SkillTreeGroup = {
  id: string;
  code: string;
  name: string;
  description: string | null;
  skills: Skill[];
};

export interface SkillRecommendation {
  skill_id: string;
  skill_code: string;
  skill_name: string;
  display_id?: string | null;
  domain?: string | null;
  sub_domain?: string | null;
  skill_family?: string | null;
  category: string;
  description?: string | null;
  match_score?: number | null;
  matched_document?: string | null;
  target_unit_number?: number | null;
  target_unit_title?: string | null;
  target_level?: string;
  target_level_index?: number;
  target_level_title?: string;
  target_level_sub?: string | null;
  level_progression?: string | null;
  reason: string;
  is_assigned: boolean;
  is_starred: boolean;
}

export type SkillCreatePayload = {
  code: string;
  name: string;
  display_id?: string;
  group_id?: string | null;
  domain?: string;
  sub_domain?: string;
  skill_family?: string;
  classification?: string;
  category?: string;
  description?: string;
  rubrics?: {
    level: SkillLevel;
    description: string;
    threshold_pct?: number;
  }[];
};

export type SkillGroupCreatePayload = {
  code: string;
  name: string;
  description?: string;
};

export type SkillGroupUpdatePayload = {
  name?: string;
  description?: string;
};

export type RubricUpdatePayload = {
  description: string;
  threshold_pct?: number;
};

export type DraftRubricItem = {
  level: SkillLevel;
  description: string;
  threshold_pct: number;
};

export type SkillRubricGeneratePayload = {
  name: string;
  classification?: string;
  domain?: string;
  sub_domain?: string;
  skill_family?: string;
  description?: string;
};

function token(): string | null {
  return typeof window === "undefined" ? null : window.localStorage.getItem(AUTH_TOKEN_KEY);
}

async function handleResponse<T>(res: Response): Promise<T> {
  if (!res.ok) {
    if (res.status === 401) throw sessionExpiredError();
    const body = await res.json().catch(() => ({}));
    const message = body?.detail || `Request failed with status ${res.status}`;
    throw new Error(typeof message === "string" ? message : JSON.stringify(message));
  }
  if (res.status === 204) {
    return {} as T;
  }
  return res.json() as Promise<T>;
}

export const skillApi = {
  // --- Admin API ---
  async listGroups(): Promise<SkillGroup[]> {
    const auth = token();
    const res = await fetch(`${API_URL}/api/admin/skills/groups`, {
      headers: auth ? { Authorization: `Bearer ${auth}` } : {},
    });
    return handleResponse<SkillGroup[]>(res);
  },

  async createGroup(payload: SkillGroupCreatePayload): Promise<SkillGroup> {
    const auth = token();
    const res = await fetch(`${API_URL}/api/admin/skills/groups`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(auth ? { Authorization: `Bearer ${auth}` } : {}),
      },
      body: JSON.stringify(payload),
    });
    return handleResponse<SkillGroup>(res);
  },

  async updateGroup(groupId: string, payload: SkillGroupUpdatePayload): Promise<SkillGroup> {
    const auth = token();
    const res = await fetch(`${API_URL}/api/admin/skills/groups/${groupId}`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        ...(auth ? { Authorization: `Bearer ${auth}` } : {}),
      },
      body: JSON.stringify(payload),
    });
    return handleResponse<SkillGroup>(res);
  },

  async deleteGroup(groupId: string): Promise<void> {
    const auth = token();
    const res = await fetch(`${API_URL}/api/admin/skills/groups/${groupId}`, {
      method: "DELETE",
      headers: auth ? { Authorization: `Bearer ${auth}` } : {},
    });
    return handleResponse<void>(res);
  },

  async listAdminSkills(groupId?: string, search?: string): Promise<Skill[]> {
    const auth = token();
    const url = new URL(`${API_URL}/api/admin/skills`);
    if (groupId) url.searchParams.set("group_id", groupId);
    if (search) url.searchParams.set("search", search);

    const res = await fetch(url.toString(), {
      headers: auth ? { Authorization: `Bearer ${auth}` } : {},
    });
    return handleResponse<Skill[]>(res);
  },

  async createAdminSkill(payload: SkillCreatePayload): Promise<Skill> {
    const auth = token();
    const res = await fetch(`${API_URL}/api/admin/skills`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(auth ? { Authorization: `Bearer ${auth}` } : {}),
      },
      body: JSON.stringify(payload),
    });
    return handleResponse<Skill>(res);
  },

  async updateAdminSkill(
    skillId: string,
    payload: {
      name?: string;
      group_id?: string | null;
      display_id?: string;
      domain?: string;
      sub_domain?: string;
      skill_family?: string;
      classification?: string;
      category?: string;
      description?: string;
    }
  ): Promise<Skill> {
    const auth = token();
    const res = await fetch(`${API_URL}/api/admin/skills/${skillId}`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        ...(auth ? { Authorization: `Bearer ${auth}` } : {}),
      },
      body: JSON.stringify(payload),
    });
    return handleResponse<Skill>(res);
  },

  async deleteAdminSkill(skillId: string): Promise<void> {
    const auth = token();
    const res = await fetch(`${API_URL}/api/admin/skills/${skillId}`, {
      method: "DELETE",
      headers: auth ? { Authorization: `Bearer ${auth}` } : {},
    });
    return handleResponse<void>(res);
  },

  async generateDraftRubrics(
    payload: SkillRubricGeneratePayload
  ): Promise<{ rubrics: DraftRubricItem[] }> {
    const auth = token();
    const res = await fetch(`${API_URL}/api/admin/skills/generate-rubric`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(auth ? { Authorization: `Bearer ${auth}` } : {}),
      },
      body: JSON.stringify(payload),
    });
    return handleResponse<{ rubrics: DraftRubricItem[] }>(res);
  },

  async updateAdminRubric(
    skillId: string,
    level: SkillLevel,
    payload: RubricUpdatePayload
  ): Promise<SkillLevelRubric> {
    const auth = token();
    const res = await fetch(`${API_URL}/api/admin/skills/${skillId}/rubrics/${level}`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        ...(auth ? { Authorization: `Bearer ${auth}` } : {}),
      },
      body: JSON.stringify(payload),
    });
    return handleResponse<SkillLevelRubric>(res);
  },

  // --- Catalog API (For browsing taxonomy) ---
  async getCatalogTree(): Promise<SkillTreeGroup[]> {
    const auth = token();
    const res = await fetch(`${API_URL}/api/skills/catalog`, {
      headers: auth ? { Authorization: `Bearer ${auth}` } : {},
    });
    return handleResponse<SkillTreeGroup[]>(res);
  },

  // --- Class Scoped API (For trainers) ---
  async listClassSkills(classId: string): Promise<Skill[]> {
    const auth = token();
    const res = await fetch(`${API_URL}/api/classes/${classId}/skills`, {
      headers: auth ? { Authorization: `Bearer ${auth}` } : {},
    });
    return handleResponse<Skill[]>(res);
  },

  async assignSkillsToClass(classId: string, skillIds: string[]): Promise<Skill[]> {
    const auth = token();
    const res = await fetch(`${API_URL}/api/classes/${classId}/skills/assign`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(auth ? { Authorization: `Bearer ${auth}` } : {}),
      },
      body: JSON.stringify({ skill_ids: skillIds }),
    });
    return handleResponse<Skill[]>(res);
  },

  async unassignSkillFromClass(classId: string, skillId: string): Promise<void> {
    const auth = token();
    const res = await fetch(`${API_URL}/api/classes/${classId}/skills/${skillId}`, {
      method: "DELETE",
      headers: auth ? { Authorization: `Bearer ${auth}` } : {},
    });
    return handleResponse<void>(res);
  },

  async toggleSkillStar(
    classId: string,
    skillId: string,
    isStarred?: boolean
  ): Promise<Skill> {
    const auth = token();
    const res = await fetch(`${API_URL}/api/classes/${classId}/skills/${skillId}/star`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        ...(auth ? { Authorization: `Bearer ${auth}` } : {}),
      },
      body: JSON.stringify(isStarred !== undefined ? { is_starred: isStarred } : {}),
    });
    return handleResponse<Skill>(res);
  },

  async getSkillRecommendations(classId: string): Promise<SkillRecommendation[]> {
    const auth = token();
    const res = await fetch(`${API_URL}/api/classes/${classId}/skills/recommendations`, {
      headers: auth ? { Authorization: `Bearer ${auth}` } : {},
    });
    return handleResponse<SkillRecommendation[]>(res);
  },
};
