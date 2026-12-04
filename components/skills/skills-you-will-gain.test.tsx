// @vitest-environment jsdom
import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SkillsYouWillGain } from "./skills-you-will-gain";
import {
  skillProfileApi,
  type StudentClassSkill,
  type StudentClassSkillClasses,
  type StudentClassSkills,
} from "@/lib/skill-profile-api";

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

const CLASS_ID = "class-alpha";

function skill(overrides: Partial<StudentClassSkill> = {}): StudentClassSkill {
  return {
    skill_id: "skill-1",
    code: "CMAKE",
    name: "CMake (C++ Build Tool)",
    group_name: "C/C++ & Low-Level Systems Programming",
    description: "Write CMakeLists.txt files and manage build targets.",
    assessed: false,
    status: "NOT_ASSESSED",
    level: null,
    attained_at: null,
    ...overrides,
  };
}

function clazz(
  skills: StudentClassSkill[],
  overrides: Partial<StudentClassSkills> = {},
): StudentClassSkills {
  return {
    class_id: CLASS_ID,
    class_code: "A-205",
    class_name: "Class Alpha",
    semester: "HK1",
    academic_year: "2026-2027",
    skills,
    ...overrides,
  };
}

function payload(classes: StudentClassSkills[]): StudentClassSkillClasses {
  return { classes };
}

describe("SkillsYouWillGain", () => {
  let host: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
    vi.restoreAllMocks();
  });

  afterEach(() => {
    try {
      act(() => {
        root.unmount();
      });
    } catch {
      // already unmounted
    }
    host.remove();
    vi.restoreAllMocks();
  });

  async function render(classId = CLASS_ID) {
    await act(async () => {
      root.render(<SkillsYouWillGain classId={classId} />);
      await Promise.resolve();
      await Promise.resolve();
    });
  }

  function cards(): HTMLElement[] {
    return Array.from(host.querySelectorAll("article"));
  }

  function retryButton(): HTMLButtonElement | null {
    const found = Array.from(host.querySelectorAll("button")).find((button) =>
      (button.textContent ?? "").includes("Retry"),
    );
    return (found as HTMLButtonElement | undefined) ?? null;
  }

  it("renders skills grouped by group name", async () => {
    vi.spyOn(skillProfileApi, "myClasses").mockResolvedValue(
      payload([
        clazz([
          skill({ skill_id: "s1", code: "CMAKE", name: "CMake" }),
          skill({ skill_id: "s2", code: "OOP", name: "OOP Design" }),
          skill({
            skill_id: "s3",
            code: "SQL",
            name: "SQL Queries",
            group_name: "Data",
          }),
        ]),
      ]),
    );

    await render();

    const headings = Array.from(host.querySelectorAll("h4")).map(
      (node) => node.textContent,
    );
    expect(headings).toEqual([
      "C/C++ & Low-Level Systems Programming",
      "Data",
    ]);
    expect(cards()).toHaveLength(3);
    expect(host.textContent).toContain("3 skills");
  });

  it("shows the skill description", async () => {
    vi.spyOn(skillProfileApi, "myClasses").mockResolvedValue(
      payload([
        clazz([
          skill({ description: "Write CMakeLists.txt files and manage targets." }),
        ]),
      ]),
    );

    await render();

    expect(host.textContent).toContain(
      "Write CMakeLists.txt files and manage targets.",
    );
    const description = host.querySelector("article p");
    expect(description).not.toBeNull();
    expect(description?.className).toContain("line-clamp-2");
  });

  it("renders the light notice when the class has no skills", async () => {
    vi.spyOn(skillProfileApi, "myClasses").mockResolvedValue(
      payload([clazz([])]),
    );

    await render();

    expect(host.textContent).toContain(
      "No skills have been assigned to this class yet.",
    );
    expect(cards()).toHaveLength(0);
    expect(host.textContent).not.toContain("0 skills");
    expect(retryButton()).toBeNull();

    const notice = host.querySelector("p.border-dashed");
    expect(notice).not.toBeNull();
    expect(notice?.className).toContain("border-dashed");
    expect(notice?.className).not.toContain("DFB2A6");
  });

  it("filters to the mounted class only", async () => {
    vi.spyOn(skillProfileApi, "myClasses").mockResolvedValue(
      payload([
        clazz([skill({ skill_id: "leak", name: "Should Not Appear" })], {
          class_id: "other-class",
          class_code: "B-999",
        }),
        clazz([skill({ skill_id: "mine", name: "CMake" })]),
      ]),
    );

    await render();

    expect(host.textContent).toContain("CMake");
    expect(host.textContent).not.toContain("Should Not Appear");
    expect(cards()).toHaveLength(1);
  });

  it("renders the empty notice when the student is not enrolled", async () => {
    vi.spyOn(skillProfileApi, "myClasses").mockResolvedValue(payload([]));

    await render();

    expect(host.textContent).toContain(
      "No skills have been assigned to this class yet.",
    );
    expect(retryButton()).toBeNull();
    expect(host.textContent).not.toContain("Failed");
  });

  it("shows an error with a retry button when the request fails", async () => {
    vi.spyOn(skillProfileApi, "myClasses").mockRejectedValue(
      new Error("Cannot reach backend"),
    );

    await render();

    expect(host.textContent).toContain("Cannot reach backend");
    expect(retryButton()).not.toBeNull();
  });

  it("retry re-fetches and recovers to the populated state", async () => {
    const spy = vi
      .spyOn(skillProfileApi, "myClasses")
      .mockRejectedValueOnce(new Error("first failure"))
      .mockResolvedValueOnce(
        payload([clazz([skill({ skill_id: "s1", name: "CMake" })])]),
      );

    await render();
    expect(host.textContent).toContain("first failure");
    expect(spy).toHaveBeenCalledTimes(1);

    const retry = retryButton();
    expect(retry).not.toBeNull();
    await act(async () => {
      retry!.click();
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(spy).toHaveBeenCalledTimes(2);
    expect(host.textContent).toContain("CMake");
    expect(host.textContent).not.toContain("first failure");
    expect(retryButton()).toBeNull();
  });

  it("handles a null description without breaking", async () => {
    vi.spyOn(skillProfileApi, "myClasses").mockResolvedValue(
      payload([clazz([skill({ description: null })])]),
    );

    await render();

    expect(cards()).toHaveLength(1);
    expect(host.textContent).toContain("CMake (C++ Build Tool)");
    expect(host.querySelectorAll("article p")).toHaveLength(0);
  });
});
