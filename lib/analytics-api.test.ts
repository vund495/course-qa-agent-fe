import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { AUTH_TOKEN_KEY } from "@/components/ui/nav-config";
import { analyticsApi, type ClassAnalytics } from "./analytics-api";

class MemoryStorage {
  private values = new Map<string, string>();

  clear() {
    this.values.clear();
  }

  getItem(key: string) {
    return this.values.get(key) ?? null;
  }

  setItem(key: string, value: string) {
    this.values.set(key, value);
  }

  removeItem(key: string) {
    this.values.delete(key);
  }
}

type FetchCall = { url: string; init?: RequestInit };

function setupMockFetch(body: unknown, status = 200) {
  const calls: FetchCall[] = [];
  const originalFetch = globalThis.fetch;

  globalThis.fetch = (async (url: string | URL | Request, init?: RequestInit) => {
    calls.push({ url: String(url), init });
    return new Response(JSON.stringify(body), {
      status,
      headers: { "Content-Type": "application/json" },
    });
  }) as typeof fetch;

  return { calls, restore: () => void (globalThis.fetch = originalFetch) };
}

const originalWindow = (globalThis as { window?: unknown }).window;
let local: MemoryStorage;

const PAYLOAD = {
  class_id: "11111111-1111-1111-1111-111111111111",
  generated_at: "2026-11-23T10:00:00Z",
  window: { days: 30, from: "2026-10-25T00:00:00Z", to: "2026-11-23T10:00:00Z" },
  is_empty: false,
  totals: {
    questions: 12,
    answers: 14,
    distinct_students: 8,
    enrolled_students: 40,
    web_fallback_answers: 3,
  },
  questions_over_time: {
    granularity: "day",
    points: [{ date: "2026-11-23", questions: 2, answers: 2 }],
  },
  answer_quality: {
    helpful: 5,
    not_helpful: 6,
    no_feedback: 3,
    helpful_rate: 0.455,
  },
} satisfies ClassAnalytics;

describe("analytics-api", () => {
  beforeEach(() => {
    local = new MemoryStorage();
    (globalThis as { window?: unknown }).window = { localStorage: local };
  });

  afterEach(() => {
    (globalThis as { window?: unknown }).window = originalWindow;
  });

  it("builds the URL with days=7", async () => {
    const { calls, restore } = setupMockFetch(PAYLOAD);
    try {
      await analyticsApi.getClassAnalytics("abc-123", 7);
      expect(calls).toHaveLength(1);
      expect(calls[0].url).toContain("/api/classes/abc-123/analytics?days=7");
    } finally {
      restore();
    }
  });

  it("builds the URL with days=90 and defaults to 30", async () => {
    const { calls, restore } = setupMockFetch(PAYLOAD);
    try {
      await analyticsApi.getClassAnalytics("abc-123", 90);
      await analyticsApi.getClassAnalytics("abc-123");
      expect(calls[0].url).toContain("days=90");
      expect(calls[1].url).toContain("days=30");
    } finally {
      restore();
    }
  });

  it("encodes the class id", async () => {
    const { calls, restore } = setupMockFetch(PAYLOAD);
    try {
      await analyticsApi.getClassAnalytics("a b/c", 30);
      expect(calls[0].url).toContain("/api/classes/a%20b%2Fc/analytics");
    } finally {
      restore();
    }
  });

  it("sends the bearer token when one is stored", async () => {
    local.setItem(AUTH_TOKEN_KEY, "jwt-abc");
    const { calls, restore } = setupMockFetch(PAYLOAD);
    try {
      await analyticsApi.getClassAnalytics("abc-123", 30);
      const headers = calls[0].init?.headers as Record<string, string>;
      expect(headers.Authorization).toBe("Bearer jwt-abc");
    } finally {
      restore();
    }
  });

  it("omits the Authorization header when no token is stored", async () => {
    const { calls, restore } = setupMockFetch(PAYLOAD);
    try {
      await analyticsApi.getClassAnalytics("abc-123", 30);
      expect(calls[0].init?.headers).toBeUndefined();
    } finally {
      restore();
    }
  });

  it("throws an Error carrying detail on 403", async () => {
    const { restore } = setupMockFetch(
      { detail: "Only an admin or one of this class' trainers can change its configuration." },
      403,
    );
    try {
      await expect(analyticsApi.getClassAnalytics("abc-123", 30)).rejects.toThrow(
        /Only an admin or one of this class/,
      );
    } finally {
      restore();
    }
  });

  it("falls back to a status message when the body has no detail", async () => {
    const { restore } = setupMockFetch({}, 500);
    try {
      await expect(analyticsApi.getClassAnalytics("abc-123", 30)).rejects.toThrow(
        /status 500/,
      );
    } finally {
      restore();
    }
  });
});
