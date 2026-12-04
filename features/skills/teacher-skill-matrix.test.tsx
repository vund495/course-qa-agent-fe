// @vitest-environment jsdom
import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TeacherSkillMatrix } from "./teacher-skill-matrix";
import {
  skillProfileApi,
  type ClassSkillMatrix,
} from "@/lib/skill-profile-api";

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((res) => {
    resolve = res;
  });
  return { promise, resolve };
}

function matrix(overrides: Partial<ClassSkillMatrix> = {}): ClassSkillMatrix {
  return {
    class_id: "c1",
    class_code: "CS101",
    class_name: "Intro",
    skills: [{ skill_id: "s1", code: "OOP", name: "OOP", group_name: null }],
    students: [
      { student_id: "st1", student_code: "S1", full_name: "Student One" },
    ],
    rows: [
      {
        student_id: "st1",
        levels: [{ skill_id: "s1", status: "ATTAINED", level: "BASIC" }],
      },
    ],
    page: 1,
    page_size: 25,
    total_students: 1,
    ...overrides,
  };
}

function statusMatrix(): ClassSkillMatrix {
  return matrix({
    skills: [
      { skill_id: "s1", code: "OOP", name: "OOP", group_name: null },
      { skill_id: "s2", code: "SQL", name: "SQL", group_name: null },
      { skill_id: "s3", code: "TEST", name: "Testing", group_name: null },
    ],
    rows: [
      {
        student_id: "st1",
        levels: [
          { skill_id: "s1", status: "ATTAINED", level: "BASIC" },
          { skill_id: "s2", status: "NOT_ATTAINED", level: null },
          { skill_id: "s3", status: "NOT_ASSESSED", level: null },
        ],
      },
    ],
  });
}

describe("TeacherSkillMatrix", () => {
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

  async function flush() {
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });
  }

  function clickButton(label: string) {
    const button = Array.from(host.querySelectorAll("button")).find((item) =>
      item.textContent?.includes(label),
    );
    expect(button).toBeTruthy();
    act(() => {
      button?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });
  }

  it("renders attained, not attained and not assessed states", async () => {
    vi.spyOn(skillProfileApi, "classMatrix").mockResolvedValue(statusMatrix());

    await act(async () => {
      root.render(<TeacherSkillMatrix classId="c1" />);
    });
    await flush();

    expect(host.textContent).toContain("Student attainment matrix");
    expect(host.textContent).toContain("Student One");
    expect(host.textContent).toContain("Basic");
    expect(host.textContent).toContain("Not yet attained");
    expect(host.textContent).toContain("Not assessed");
  });

  it("shows a permission error and retries", async () => {
    vi.spyOn(skillProfileApi, "classMatrix")
      .mockRejectedValueOnce(
        new Error(
          "Only an administrator or a trainer of this class can manage skills.",
        ),
      )
      .mockResolvedValueOnce(matrix());

    await act(async () => {
      root.render(<TeacherSkillMatrix classId="c1" />);
    });
    await flush();
    expect(host.textContent).toContain("Only an administrator");
    clickButton("Retry");
    await flush();
    expect(host.textContent).toContain("Student One");
    expect(host.textContent).not.toContain("Only an administrator");
  });

  it("pages through students and requests the next page", async () => {
    const spy = vi
      .spyOn(skillProfileApi, "classMatrix")
      .mockResolvedValueOnce(
        matrix({
          students: [
            { student_id: "st1", student_code: "S1", full_name: "Student One" },
          ],
          rows: [
            {
              student_id: "st1",
              levels: [{ skill_id: "s1", status: "ATTAINED", level: "BASIC" }],
            },
          ],
          total_students: 30,
        }),
      )
      .mockResolvedValueOnce(
        matrix({
          page: 2,
          students: [
            { student_id: "st2", student_code: "S2", full_name: "Student Two" },
          ],
          rows: [
            {
              student_id: "st2",
              levels: [{ skill_id: "s1", status: "NOT_ATTAINED", level: null }],
            },
          ],
          total_students: 30,
        }),
      );

    await act(async () => {
      root.render(<TeacherSkillMatrix classId="c1" />);
    });
    await flush();
    expect(host.textContent).toContain("Student One");

    clickButton("Next");
    await flush();
    expect(spy).toHaveBeenLastCalledWith("c1", 2, 25);
    expect(host.textContent).toContain("Student Two");
    expect(host.textContent).not.toContain("Student One");
  });

  it("ignores a stale class response when the class changes", async () => {
    const slowA = deferred<ClassSkillMatrix>();
    const fastB = deferred<ClassSkillMatrix>();
    vi.spyOn(skillProfileApi, "classMatrix")
      .mockReturnValueOnce(slowA.promise)
      .mockReturnValueOnce(fastB.promise);

    await act(async () => {
      root.render(<TeacherSkillMatrix classId="A" />);
    });
    await flush();
    await act(async () => {
      root.render(<TeacherSkillMatrix classId="B" />);
    });
    await flush();

    await act(async () => {
      fastB.resolve(
        matrix({
          class_id: "B",
          students: [
            { student_id: "stB", student_code: "SB", full_name: "Student B" },
          ],
          rows: [
            {
              student_id: "stB",
              levels: [{ skill_id: "s1", status: "ATTAINED", level: "ADVANCED" }],
            },
          ],
        }),
      );
      await fastB.promise;
    });
    await flush();
    expect(host.textContent).toContain("Student B");

    await act(async () => {
      slowA.resolve(
        matrix({
          class_id: "A",
          students: [
            { student_id: "stA", student_code: "SA", full_name: "Student A" },
          ],
          rows: [
            {
              student_id: "stA",
              levels: [{ skill_id: "s1", status: "ATTAINED", level: "BASIC" }],
            },
          ],
        }),
      );
      await slowA.promise;
    });
    await flush();

    expect(host.textContent).toContain("Student B");
    expect(host.textContent).not.toContain("Student A");
  });

  it("refetches new skill columns when refreshKey changes", async () => {
    vi.spyOn(skillProfileApi, "classMatrix")
      .mockResolvedValueOnce(matrix())
      .mockResolvedValueOnce(
        matrix({
          skills: [
            { skill_id: "s1", code: "OOP", name: "OOP", group_name: null },
            { skill_id: "s2", code: "SQL", name: "SQL", group_name: null },
          ],
          rows: [
            {
              student_id: "st1",
              levels: [
                { skill_id: "s1", status: "ATTAINED", level: "BASIC" },
                { skill_id: "s2", status: "NOT_ASSESSED", level: null },
              ],
            },
          ],
        }),
      );

    await act(async () => {
      root.render(<TeacherSkillMatrix classId="c1" refreshKey={0} />);
    });
    await flush();
    expect(host.textContent).not.toContain("SQL");

    await act(async () => {
      root.render(<TeacherSkillMatrix classId="c1" refreshKey={1} />);
    });
    await flush();
    expect(host.textContent).toContain("SQL");
    expect(host.textContent).toContain("Not assessed");
  });

  it("does not write a late response after unmount", async () => {
    const pending = deferred<ClassSkillMatrix>();
    vi.spyOn(skillProfileApi, "classMatrix").mockReturnValue(pending.promise);

    await act(async () => {
      root.render(<TeacherSkillMatrix classId="c1" />);
      await Promise.resolve();
    });
    act(() => {
      root.unmount();
    });
    await act(async () => {
      pending.resolve(matrix());
      await pending.promise;
    });
    expect(host.textContent).toBe("");
  });
});
