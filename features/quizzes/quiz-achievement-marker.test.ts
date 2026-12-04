// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  consumeQuizAchievementPending,
  consumeQuizAchievementPendingAttempt,
  hasQuizAchievementPending,
  hasQuizAchievementPendingAttempt,
  markQuizAchievementPending,
  markQuizAchievementPendingAttempt,
} from "./quiz-achievement-marker";

function restoreSessionStorage(descriptor: PropertyDescriptor | undefined) {
  if (descriptor) {
    Object.defineProperty(window, "sessionStorage", descriptor);
  } else {
    delete (window as unknown as Record<string, unknown>).sessionStorage;
  }
}

describe("quiz achievement marker storage safety", () => {
  beforeEach(() => {
    window.sessionStorage.clear();
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    window.sessionStorage.clear();
  });

  it("does not throw when the sessionStorage getter itself is denied", () => {
    const descriptor = Object.getOwnPropertyDescriptor(window, "sessionStorage");
    Object.defineProperty(window, "sessionStorage", {
      configurable: true,
      get() {
        throw new DOMException("storage denied", "SecurityError");
      },
    });

    try {
      expect(() => markQuizAchievementPending("u1", "a1")).not.toThrow();
      expect(() => markQuizAchievementPendingAttempt("a1")).not.toThrow();
      expect(hasQuizAchievementPending("u1", "a1")).toBe(false);
      expect(hasQuizAchievementPendingAttempt("a1")).toBe(false);
      expect(consumeQuizAchievementPending("u1", "a1")).toBe(false);
      expect(consumeQuizAchievementPendingAttempt("a1")).toBe(false);
    } finally {
      restoreSessionStorage(descriptor);
    }
  });

  it("does not throw when setItem is denied", () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("set denied", "SecurityError");
    });

    expect(() => markQuizAchievementPending("u1", "a1")).not.toThrow();
    expect(() => markQuizAchievementPendingAttempt("a1")).not.toThrow();
    expect(hasQuizAchievementPending("u1", "a1")).toBe(false);
    expect(hasQuizAchievementPendingAttempt("a1")).toBe(false);
  });

  it("does not throw when getItem is denied", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new DOMException("get denied", "SecurityError");
    });

    expect(hasQuizAchievementPending("u1", "a1")).toBe(false);
    expect(hasQuizAchievementPendingAttempt("a1")).toBe(false);
    expect(consumeQuizAchievementPending("u1", "a1")).toBe(false);
    expect(consumeQuizAchievementPendingAttempt("a1")).toBe(false);
  });

  it("does not throw when removeItem is denied", () => {
    markQuizAchievementPending("u1", "a1");
    markQuizAchievementPendingAttempt("a1");
    vi.spyOn(Storage.prototype, "removeItem").mockImplementation(() => {
      throw new DOMException("remove denied", "SecurityError");
    });

    expect(consumeQuizAchievementPending("u1", "a1")).toBe(false);
    expect(consumeQuizAchievementPendingAttempt("a1")).toBe(false);
  });
});
