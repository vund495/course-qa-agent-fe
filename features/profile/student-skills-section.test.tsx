// @vitest-environment jsdom
import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ProfileSkillsSlot } from "./student-skills-section";
import {
  skillProfileApi,
  type StudentAchievements,
} from "@/lib/skill-profile-api";

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

const achievements: StudentAchievements = {
  skills: [
    {
      skill_id: "s1",
      code: "OOP",
      name: "OOP Design",
      group_name: "Programming",
      level: "BASIC",
      attained_at: "2026-11-20T10:15:00Z",
      evidence: {
        class_id: "c1",
        class_code: "CS101",
        class_name: "Intro to CS",
        quiz_title: "Quiz One",
        score: 8,
        max_score: 10,
        percentage: 80,
      },
    },
    {
      skill_id: "s2",
      code: "SQL",
      name: "SQL",
      group_name: "Data",
      level: "ADVANCED",
      attained_at: "2026-11-21T09:00:00Z",
      evidence: null,
    },
    {
      skill_id: "s3",
      code: "LEGACY",
      name: "Legacy Alias",
      group_name: "Programming",
      level: "NO_EXPERIENCE",
      attained_at: "2026-11-22T09:00:00Z",
      evidence: {
        class_id: "c1",
        class_code: "CS101",
        class_name: "Intro to CS",
        quiz_title: "Alias Quiz",
        score: 0,
        max_score: 6,
        percentage: 0,
      },
    },
  ],
};

describe("StudentSkillsSection", () => {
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
      // already unmounted by the test that checks unmount behavior
    }
    host.remove();
    vi.restoreAllMocks();
  });

  async function render(role = "student") {
    await act(async () => {
      root.render(<ProfileSkillsSlot role={role} />);
      await Promise.resolve();
      await Promise.resolve();
    });
  }

  function skillButton(name: string): HTMLButtonElement {
    const button = Array.from(host.querySelectorAll("button")).find((item) =>
      item.textContent?.includes(name),
    );
    if (!button) throw new Error(`Skill row not found: ${name}`);
    return button as HTMLButtonElement;
  }

  it("shows only skill names and levels before a row is opened", async () => {
    const spy = vi
      .spyOn(skillProfileApi, "myAchievements")
      .mockResolvedValue(achievements);

    await render("trainer");
    expect(spy).not.toHaveBeenCalled();
    expect(host.textContent).not.toContain("Achievements");

    await render("student");
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(host.textContent).toContain("OOP Design");
    expect(host.textContent).toContain("Basic");
    expect(host.textContent).toContain("SQL");
    expect(host.textContent).toContain("Advanced");
    expect(host.textContent).toContain("Legacy Alias");
    expect(host.textContent).toContain("No Experience");
    // Detail must not leak before the disclosure is opened.
    expect(host.textContent).not.toContain("CS101");
    expect(host.textContent).not.toContain("Quiz One");
    expect(host.textContent).not.toContain("80%");
    expect(host.textContent).not.toContain("2026");
  });

  it("opens and closes the evidence detail from the keyboard and row button", async () => {
    vi.spyOn(skillProfileApi, "myAchievements").mockResolvedValue(achievements);
    await render("student");
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });

    const row = skillButton("OOP Design");
    expect(row.getAttribute("aria-expanded")).toBe("false");
    await act(async () => {
      row.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });
    expect(row.getAttribute("aria-expanded")).toBe("true");
    expect(host.textContent).toContain("Intro to CS (CS101)");
    expect(host.textContent).toContain("Quiz One");
    expect(host.textContent).toContain("8/10 (80%)");

    await act(async () => {
      row.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    });
    expect(row.getAttribute("aria-expanded")).toBe("false");
    expect(host.textContent).not.toContain("Quiz One");

    await act(async () => {
      row.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });
    expect(host.textContent).toContain("Quiz One");
    await act(async () => {
      row.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });
    expect(host.textContent).not.toContain("Quiz One");
  });

  it("shows unavailable evidence instead of inventing totals", async () => {
    vi.spyOn(skillProfileApi, "myAchievements").mockResolvedValue({
      skills: [achievements.skills[1]],
    });
    await render("student");
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });

    await act(async () => {
      skillButton("SQL").dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });
    expect(host.textContent).toContain("Unavailable");
    expect(host.textContent).not.toContain("0/");
  });

  it("shows no attained state without fabricating a skill", async () => {
    vi.spyOn(skillProfileApi, "myAchievements").mockResolvedValue({ skills: [] });
    await render("student");
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(host.textContent).toContain("No skill attained yet");
    expect(host.textContent).not.toContain("Not assessed");
  });

  it("shows an error and retries", async () => {
    vi.spyOn(skillProfileApi, "myAchievements")
      .mockRejectedValueOnce(new Error("boom"))
      .mockResolvedValueOnce({ skills: [] });
    await render("student");
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(host.textContent).toContain("boom");
    const retry = Array.from(host.querySelectorAll("button")).find((button) =>
      button.textContent?.includes("Retry"),
    );
    await act(async () => {
      retry?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(host.textContent).toContain("No skill attained yet");
  });

  it("does not write state after unmount", async () => {
    let resolveAchievements: (value: StudentAchievements) => void = () => {};
    vi.spyOn(skillProfileApi, "myAchievements").mockReturnValue(
      new Promise((resolve) => {
        resolveAchievements = resolve;
      }),
    );

    await act(async () => {
      root.render(<ProfileSkillsSlot role="student" />);
      await Promise.resolve();
    });
    act(() => {
      root.unmount();
    });
    await act(async () => {
      resolveAchievements(achievements);
      await Promise.resolve();
    });
    expect(host.textContent).toBe("");
  });
});
