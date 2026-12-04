// @vitest-environment jsdom
import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { StudentQuizResult } from "./student-quiz-result";
import {
  studentQuizResultApi,
  type QuizAttemptResult,
} from "@/lib/quiz-api";
import {
  studentQuizApi,
  type QuizAttemptSession,
  type SkillMasteryRadarItem,
} from "@/lib/student-quiz-api";
import {
  consumeQuizAchievementPending,
  hasQuizAchievementPending,
  hasQuizAchievementPendingAttempt,
  markQuizAchievementPending,
  markQuizAchievementPendingAttempt,
} from "./quiz-achievement-marker";

type ProfileIdentity = { id: string; username: string } | null;

const profileState = vi.hoisted(() => ({
  current: { id: "u1", username: "Nguyen Van A" } as ProfileIdentity,
}));

vi.mock("@/features/profile/profile-context", () => ({
  useProfile: () => ({ profile: profileState.current }),
}));

vi.mock("next/link", () => ({
  default: ({
    href,
    children,
  }: {
    href: string;
    children: React.ReactNode;
  }) => <a href={href}>{children}</a>,
}));

vi.mock("@/components/ui/dialog", () => {
  const Box = ({ children }: { children: React.ReactNode }) => <>{children}</>;
  return {
    Dialog: ({
      open,
      onOpenChange,
      children,
    }: {
      open: boolean;
      onOpenChange: (open: boolean) => void;
      children: React.ReactNode;
    }) =>
      open ? (
        <div role="dialog">
          <button type="button" onClick={() => onOpenChange(false)}>
            Close test dialog
          </button>
          {children}
        </div>
      ) : null,
    DialogContent: Box,
    DialogHeader: Box,
    DialogTitle: Box,
    DialogDescription: Box,
    DialogFooter: Box,
    DialogClose: Box,
  };
});

const NOW = "2026-11-23T03:00:00Z";

function result(overrides: Partial<QuizAttemptResult> = {}): QuizAttemptResult {
  return {
    id: "a1",
    quiz_id: "q1",
    quiz_title: "C++ Demo Quiz",
    student_id: "u1",
    status: "SUBMITTED",
    started_at: NOW,
    submitted_at: NOW,
    graded_at: NOW,
    total_score: 6,
    max_score: 6,
    passing_score: 4.2,
    passing_percentage: 70,
    percentage: 100,
    is_passed: true,
    official: true,
    show_explanations: false,
    questions: [],
    ...overrides,
  };
}

function radar(
  skill_name: string,
  achieved_level: string,
  skill_code = "SKILL",
): SkillMasteryRadarItem {
  return {
    skill_id: `s-${skill_code}`,
    skill_code,
    skill_name,
    achieved_level,
    ceiling_level: "BASIC",
    percentage: 100,
    is_blocked: false,
    blocked_at: null,
    reason: null,
    foundation_gaps: [],
    breakdown: {},
  };
}

function session(
  radarItems: SkillMasteryRadarItem[],
  overrides: Record<string, unknown> = {},
): QuizAttemptSession {
  return {
    attempt_id: "a1",
    quiz_id: "q1",
    quiz_title: "C++ Demo Quiz",
    quiz_description: null,
    time_limit_minutes: 15,
    status: "SUBMITTED",
    started_at: NOW,
    deadline_at: null,
    server_time: NOW,
    remaining_seconds: null,
    questions: [],
    answers: [],
    total_points: 6,
    answered_count: 6,
    result: {
      attempt_id: "a1",
      ...result(),
      skill_radar: radarItems,
      ...overrides,
    },
  } as unknown as QuizAttemptSession;
}

describe("StudentQuizResult achievement card", () => {
  let host: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
    profileState.current = { id: "u1", username: "Nguyen Van A" };
    window.sessionStorage.clear();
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
      // already unmounted by the unmount test
    }
    host.remove();
    window.sessionStorage.clear();
    vi.restoreAllMocks();
  });

  async function flush() {
    await act(async () => {
      await Promise.resolve();
      await new Promise((resolve) => setTimeout(resolve, 0));
      await Promise.resolve();
    });
  }

  async function render() {
    await act(async () => {
      root.render(<StudentQuizResult quizId="q1" attemptId="a1" />);
    });
    await flush();
  }

  async function rerender() {
    await act(async () => {
      root.render(<StudentQuizResult quizId="q1" attemptId="a1" />);
    });
    await flush();
  }

  async function renderStrict() {
    await act(async () => {
      root.render(
        <React.StrictMode>
          <StudentQuizResult quizId="q1" attemptId="a1" />
        </React.StrictMode>,
      );
    });
    await flush();
  }

  it("shows the just-submitted skill levels with the profile name", async () => {
    markQuizAchievementPending("u1", "a1");
    vi.spyOn(studentQuizResultApi, "getAttemptResult").mockResolvedValue(result());
    const sessionSpy = vi
      .spyOn(studentQuizApi, "get")
      .mockResolvedValue(
        session([
          radar("OOP Design", "BASIC", "OOP"),
          radar("C++ Basics", "NO_EXPERIENCE", "CPP"),
          radar("Ignored", "NONE", "NONE"),
        ]),
      );

    await render();
    await flush();

    expect(sessionSpy).toHaveBeenCalledWith("a1");
    const dialog = host.querySelector('[role="dialog"]');
    expect(dialog).toBeTruthy();
    expect(dialog?.textContent).toContain("Congratulations!");
    expect(dialog?.textContent).toContain(
      "Nguyen Van A has achieved the following skills in this assessment.",
    );
    expect(dialog?.textContent).toContain("Close");
    expect(dialog?.textContent).toContain("View");
    expect(dialog?.textContent).not.toContain("Chúc mừng!");
    expect(dialog?.textContent).not.toContain("Đóng");
    expect(dialog?.textContent).not.toContain("đã đạt các kỹ năng");
    const view = Array.from(dialog?.querySelectorAll("a") ?? []).find(
      (anchor) =>
        anchor.textContent?.trim() === "View" &&
        anchor.getAttribute("href") === "/account",
    );
    expect(view).toBeTruthy();
    const close = Array.from(dialog?.querySelectorAll("button") ?? []).find(
      (button) => button.textContent?.trim() === "Close",
    );
    expect(close).toBeTruthy();
    expect(dialog?.textContent).toContain("Course Q&A");
    expect(dialog?.textContent).toContain("OOP Design");
    expect(dialog?.textContent).toContain("Basic");
    expect(dialog?.textContent).toContain("C++ Basics");
    expect(dialog?.textContent).toContain("No Experience");
    expect(dialog?.textContent).not.toContain("Ignored");
    expect(hasQuizAchievementPending("u1", "a1")).toBe(false);
  });

  it("does not show for FAIL and consumes the marker", async () => {
    markQuizAchievementPending("u1", "a1");
    vi.spyOn(studentQuizResultApi, "getAttemptResult").mockResolvedValue(
      result({ is_passed: false }),
    );
    const sessionSpy = vi.spyOn(studentQuizApi, "get");

    await render();
    await flush();

    expect(host.querySelector('[role="dialog"]')).toBeNull();
    expect(sessionSpy).not.toHaveBeenCalled();
    expect(hasQuizAchievementPending("u1", "a1")).toBe(false);
  });

  it("does not repeat for history/refresh without a marker", async () => {
    vi.spyOn(studentQuizResultApi, "getAttemptResult").mockResolvedValue(result());
    const sessionSpy = vi.spyOn(studentQuizApi, "get");

    await render();
    await flush();
    expect(host.querySelector('[role="dialog"]')).toBeNull();
    expect(sessionSpy).not.toHaveBeenCalled();
  });

  it("uses the radar of this attempt, including aliases and skipping NONE", async () => {
    markQuizAchievementPending("u1", "a1");
    vi.spyOn(studentQuizResultApi, "getAttemptResult").mockResolvedValue(result());
    vi.spyOn(studentQuizApi, "get").mockResolvedValue(
      session([
        radar("Legacy Skill", "NOVICE", "LEGACY"),
        radar("Only None", "NONE", "NONE"),
      ]),
    );

    await render();
    await flush();

    const text = host.querySelector('[role="dialog"]')?.textContent ?? "";
    expect(text).toContain("Legacy Skill");
    expect(text).toContain("No Experience");
    expect(text).not.toContain("Only None");
  });

  it("does not show without an attained skill", async () => {
    markQuizAchievementPending("u1", "a1");
    vi.spyOn(studentQuizResultApi, "getAttemptResult").mockResolvedValue(result());
    vi.spyOn(studentQuizApi, "get").mockResolvedValue(
      session([radar("None", "NONE")]),
    );

    await render();
    await flush();

    expect(host.querySelector('[role="dialog"]')).toBeNull();
    expect(hasQuizAchievementPending("u1", "a1")).toBe(false);
  });

  it("does not show when the result belongs to another user", async () => {
    markQuizAchievementPending("u2", "a1");
    profileState.current = { id: "u2", username: "Other Student" };
    vi.spyOn(studentQuizResultApi, "getAttemptResult").mockResolvedValue(result());
    const sessionSpy = vi.spyOn(studentQuizApi, "get");

    await render();
    await flush();

    expect(host.querySelector('[role="dialog"]')).toBeNull();
    expect(sessionSpy).not.toHaveBeenCalled();
    expect(hasQuizAchievementPending("u2", "a1")).toBe(false);
  });

  it("does not show when the attempt is not graded", async () => {
    markQuizAchievementPending("u1", "a1");
    vi.spyOn(studentQuizResultApi, "getAttemptResult").mockResolvedValue(
      result({ graded_at: null }),
    );
    const sessionSpy = vi.spyOn(studentQuizApi, "get");

    await render();
    await flush();

    expect(host.querySelector('[role="dialog"]')).toBeNull();
    expect(sessionSpy).not.toHaveBeenCalled();
  });

  it("keeps the result usable when the session read fails", async () => {
    markQuizAchievementPending("u1", "a1");
    vi.spyOn(studentQuizResultApi, "getAttemptResult").mockResolvedValue(result());
    vi.spyOn(studentQuizApi, "get").mockRejectedValue(new Error("radar unavailable"));

    await render();
    await flush();

    expect(host.textContent).toContain("C++ Demo Quiz");
    expect(host.querySelector('[role="dialog"]')).toBeNull();
    expect(hasQuizAchievementPending("u1", "a1")).toBe(false);
  });

  it("consumes the marker when the card is closed and never reopens", async () => {
    markQuizAchievementPending("u1", "a1");
    vi.spyOn(studentQuizResultApi, "getAttemptResult").mockResolvedValue(result());
    vi.spyOn(studentQuizApi, "get").mockResolvedValue(
      session([radar("OOP Design", "BASIC")]),
    );

    await render();
    await flush();
    const close = Array.from(host.querySelectorAll("button")).find((button) =>
      button.textContent?.includes("Close test dialog"),
    );
    await act(async () => {
      close?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });
    expect(host.querySelector('[role="dialog"]')).toBeNull();
    expect(hasQuizAchievementPending("u1", "a1")).toBe(false);

    await act(async () => root.unmount());
    root = createRoot(host);
    await act(async () => {
      root.render(<StudentQuizResult quizId="q1" attemptId="a1" />);
    });
    await flush();
    expect(host.querySelector('[role="dialog"]')).toBeNull();
  });

  it("does not write a late session response after unmount", async () => {
    markQuizAchievementPending("u1", "a1");
    vi.spyOn(studentQuizResultApi, "getAttemptResult").mockResolvedValue(result());
    let resolveSession: (value: QuizAttemptSession) => void = () => {};
    vi.spyOn(studentQuizApi, "get").mockReturnValue(
      new Promise((resolve) => {
        resolveSession = resolve;
      }),
    );

    await render();
    act(() => {
      root.unmount();
    });
    await act(async () => {
      resolveSession(session([radar("OOP Design", "BASIC")]));
      await Promise.resolve();
    });
    expect(host.textContent).toBe("");
  });

  it("retries the result and then shows the card", async () => {
    markQuizAchievementPending("u1", "a1");
    vi.spyOn(studentQuizResultApi, "getAttemptResult")
      .mockRejectedValueOnce(new Error("temporary"))
      .mockResolvedValueOnce(result());
    vi.spyOn(studentQuizApi, "get").mockResolvedValue(
      session([radar("OOP Design", "BASIC")]),
    );

    await render();
    await flush();
    const retry = Array.from(host.querySelectorAll("button")).find((button) =>
      button.textContent?.includes("Retry"),
    );
    expect(retry).toBeTruthy();
    await act(async () => {
      retry?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });
    await flush();
    expect(host.querySelector('[role="dialog"]')?.textContent).toContain(
      "OOP Design",
    );
    expect(hasQuizAchievementPending("u1", "a1")).toBe(false);
  });

  it("keeps a pending card when the same user's profile object refreshes", async () => {
    markQuizAchievementPending("u1", "a1");
    vi.spyOn(studentQuizResultApi, "getAttemptResult").mockResolvedValue(result());
    let resolveSession: (value: QuizAttemptSession) => void = () => {};
    const sessionSpy = vi.spyOn(studentQuizApi, "get").mockReturnValue(
      new Promise((resolve) => {
        resolveSession = resolve;
      }),
    );

    await render();
    expect(sessionSpy).toHaveBeenCalledTimes(1);

    profileState.current = { id: "u1", username: "Nguyen Van A (renamed)" };
    await rerender();
    await act(async () => {
      resolveSession(session([radar("OOP Design", "BASIC")]));
      await Promise.resolve();
    });
    await flush();

    const text = host.querySelector('[role="dialog"]')?.textContent ?? "";
    expect(text).toContain("Nguyen Van A (renamed)");
    expect(text).toContain("OOP Design");
    expect(sessionSpy).toHaveBeenCalledTimes(1);
    expect(hasQuizAchievementPending("u1", "a1")).toBe(false);

    await rerender();
    expect(host.querySelectorAll('[role="dialog"]')).toHaveLength(1);
    expect(sessionSpy).toHaveBeenCalledTimes(1);
  });

  it("starts the card when the profile arrives after the result", async () => {
    profileState.current = null;
    markQuizAchievementPending("u1", "a1");
    vi.spyOn(studentQuizResultApi, "getAttemptResult").mockResolvedValue(result());
    const sessionSpy = vi
      .spyOn(studentQuizApi, "get")
      .mockResolvedValue(session([radar("OOP Design", "BASIC")]));

    await render();
    expect(sessionSpy).not.toHaveBeenCalled();
    expect(host.querySelector('[role="dialog"]')).toBeNull();

    profileState.current = { id: "u1", username: "Late Student" };
    await rerender();

    expect(sessionSpy).toHaveBeenCalledTimes(1);
    expect(host.querySelector('[role="dialog"]')?.textContent).toContain(
      "Late Student",
    );
  });

  it("drops a pending card when the profile identity changes", async () => {
    markQuizAchievementPending("u1", "a1");
    vi.spyOn(studentQuizResultApi, "getAttemptResult").mockResolvedValue(result());
    let resolveSession: (value: QuizAttemptSession) => void = () => {};
    const sessionSpy = vi.spyOn(studentQuizApi, "get").mockReturnValue(
      new Promise((resolve) => {
        resolveSession = resolve;
      }),
    );

    await render();
    expect(sessionSpy).toHaveBeenCalledTimes(1);

    profileState.current = { id: "u2", username: "Another Student" };
    await rerender();
    await act(async () => {
      resolveSession(session([radar("OOP Design", "BASIC")]));
      await Promise.resolve();
    });
    await flush();

    expect(host.querySelector('[role="dialog"]')).toBeNull();
    expect(sessionSpy).toHaveBeenCalledTimes(1);
    expect(hasQuizAchievementPending("u1", "a1")).toBe(false);
  });

  it("shows once under StrictMode without a duplicate session read", async () => {
    markQuizAchievementPending("u1", "a1");
    vi.spyOn(studentQuizResultApi, "getAttemptResult").mockResolvedValue(result());
    const sessionSpy = vi
      .spyOn(studentQuizApi, "get")
      .mockResolvedValue(session([radar("OOP Design", "BASIC")]));

    await renderStrict();

    expect(sessionSpy).toHaveBeenCalledTimes(1);
    expect(host.querySelectorAll('[role="dialog"]')).toHaveLength(1);
    expect(host.querySelector('[role="dialog"]')?.textContent).toContain(
      "OOP Design",
    );
  });

  it("promotes an attempt-only handoff after verifying the owner", async () => {
    markQuizAchievementPendingAttempt("a1");
    vi.spyOn(studentQuizResultApi, "getAttemptResult").mockResolvedValue(result());
    const sessionSpy = vi
      .spyOn(studentQuizApi, "get")
      .mockResolvedValue(session([radar("OOP Design", "BASIC")]));

    await render();

    expect(sessionSpy).toHaveBeenCalledWith("a1");
    expect(host.querySelector('[role="dialog"]')?.textContent).toContain(
      "OOP Design",
    );
    expect(hasQuizAchievementPendingAttempt("a1")).toBe(false);
    expect(hasQuizAchievementPending("u1", "a1")).toBe(false);
  });

  it("keeps the result usable when the storage getter is denied", async () => {
    const descriptor = Object.getOwnPropertyDescriptor(window, "sessionStorage");
    Object.defineProperty(window, "sessionStorage", {
      configurable: true,
      get() {
        throw new DOMException("storage denied", "SecurityError");
      },
    });

    try {
      vi.spyOn(studentQuizResultApi, "getAttemptResult").mockResolvedValue(result());
      const sessionSpy = vi.spyOn(studentQuizApi, "get");

      await render();

      expect(host.textContent).toContain("C++ Demo Quiz");
      expect(host.querySelector('[role="dialog"]')).toBeNull();
      expect(sessionSpy).not.toHaveBeenCalled();
    } finally {
      if (descriptor) {
        Object.defineProperty(window, "sessionStorage", descriptor);
      } else {
        delete (window as unknown as Record<string, unknown>).sessionStorage;
      }
    }
  });

  it("marker helper survives storage denial without throwing", () => {
    const setItem = vi
      .spyOn(Storage.prototype, "setItem")
      .mockImplementation(() => {
        throw new Error("denied");
      });
    const getItem = vi
      .spyOn(Storage.prototype, "getItem")
      .mockImplementation(() => {
        throw new Error("denied");
      });
    expect(() => markQuizAchievementPending("u1", "a1")).not.toThrow();
    expect(hasQuizAchievementPending("u1", "a1")).toBe(false);
    expect(consumeQuizAchievementPending("u1", "a1")).toBe(false);
    setItem.mockRestore();
    getItem.mockRestore();
  });
});
