import { afterEach, describe, expect, it, vi } from "vitest";
import {
  achievedClassSkills,
  attainmentStatusLabel,
  canonicalLevel,
  highestLevel,
  isAchievedLevel,
  levelBadgeClass,
  skillLevelLabel,
  skillProfileApi,
  statusBadgeClass,
  type StudentClassSkills,
} from "./skill-profile-api";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("skill level mapping", () => {
  it("treats NO_EXPERIENCE as assessed and null/NONE as not achieved", () => {
    expect(isAchievedLevel("NO_EXPERIENCE")).toBe(true);
    expect(isAchievedLevel("BASIC")).toBe(true);
    expect(isAchievedLevel(null)).toBe(false);
    expect(isAchievedLevel("NONE")).toBe(false);
    expect(isAchievedLevel(undefined)).toBe(false);
  });

  it("normalizes legacy level aliases", () => {
    expect(canonicalLevel("NOVICE")).toBe("NO_EXPERIENCE");
    expect(canonicalLevel("BEGINNER")).toBe("BASIC");
    expect(canonicalLevel("COMPETENT")).toBe("INTERMEDIATE");
    expect(canonicalLevel("PROFICIENT")).toBe("ADVANCED");
    expect(canonicalLevel("MASTER")).toBe("EXPERT");
    expect(skillLevelLabel("NO_EXPERIENCE")).toBe("No Experience");
    expect(skillLevelLabel(null)).toBe("Not assessed");
  });

  it("keeps the highest level across multiple skills/attempts", () => {
    expect(highestLevel(["BASIC", "ADVANCED", "INTERMEDIATE"])).toBe(
      "ADVANCED",
    );
    expect(highestLevel(["NOVICE", "MASTER"])).toBe("EXPERT");
    expect(highestLevel([null, undefined, "NONE"])).toBeNull();
    expect(levelBadgeClass("ADVANCED")).toContain("teal");
  });

  it("never counts an unassessed class skill as an achievement", () => {
    const classes: StudentClassSkills[] = [
      {
        class_id: "c1",
        class_code: "CS101",
        class_name: "Intro",
        semester: "HK1",
        academic_year: "2026-2027",
        skills: [
          {
            skill_id: "s1",
            code: "OOP",
            name: "OOP",
            group_name: "Programming",
            description: null,
            assessed: true,
            status: "ATTAINED",
            level: "BASIC",
            attained_at: "2026-11-20T00:00:00Z",
          },
          {
            skill_id: "s2",
            code: "SQL",
            name: "SQL",
            group_name: "Programming",
            description: null,
            assessed: false,
            status: "NOT_ASSESSED",
            level: null,
            attained_at: null,
          },
          {
            skill_id: "s3",
            code: "TESTING",
            name: "Testing",
            group_name: "Programming",
            description: null,
            assessed: true,
            status: "NOT_ATTAINED",
            level: null,
            attained_at: null,
          },
        ],
      },
    ];
    expect(achievedClassSkills(classes).map((skill) => skill.skill_id)).toEqual([
      "s1",
    ]);
  });

  it("labels assessed-but-not-attained separately from not assessed", () => {
    expect(attainmentStatusLabel("ATTAINED", "BASIC")).toBe("Basic");
    expect(attainmentStatusLabel("NOT_ATTAINED", null)).toBe(
      "Not yet attained",
    );
    expect(attainmentStatusLabel("NOT_ASSESSED", null)).toBe("Not assessed");
    expect(statusBadgeClass("NOT_ATTAINED", null)).toContain("amber");
    expect(statusBadgeClass("NOT_ASSESSED", null)).toContain("slate");
  });
});

describe("skill profile API", () => {
  it("loads achievements and classes from the student endpoints", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse({ skills: [] }))
      .mockResolvedValueOnce(jsonResponse({ classes: [] }));
    vi.stubGlobal("fetch", fetchMock);

    await expect(skillProfileApi.myAchievements()).resolves.toEqual({
      skills: [],
    });
    await expect(skillProfileApi.myClasses()).resolves.toEqual({
      classes: [],
    });

    expect(String(fetchMock.mock.calls[0][0])).toContain(
      "/api/skills/me/achievements",
    );
    expect(String(fetchMock.mock.calls[1][0])).toContain(
      "/api/skills/me/classes",
    );
  });

  it("passes matrix pagination and surfaces permission errors", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        jsonResponse({
          class_id: "c1",
          class_code: "CS101",
          class_name: "Intro",
          skills: [],
          students: [],
          rows: [],
          page: 2,
          page_size: 10,
          total_students: 0,
        }),
      )
      .mockResolvedValueOnce(
        jsonResponse(
          { detail: "Only an administrator or a trainer of this class can manage skills." },
          403,
        ),
      );
    vi.stubGlobal("fetch", fetchMock);

    const matrix = await skillProfileApi.classMatrix("c1", 2, 10);
    expect(matrix.page).toBe(2);
    expect(String(fetchMock.mock.calls[0][0])).toContain("page=2");
    expect(String(fetchMock.mock.calls[0][0])).toContain("page_size=10");

    await expect(skillProfileApi.classMatrix("other")).rejects.toThrow(
      "Only an administrator or a trainer of this class can manage skills.",
    );
  });
});
