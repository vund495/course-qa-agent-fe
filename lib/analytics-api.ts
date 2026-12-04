/**
 * AI-214 — teacher analytics API client.
 *
 * Mirrors the backend contract in
 * `course-qa-agent-be/docs/design/ai-214-teacher-analytics.md`. Plain
 * `snake_case` types; the bearer token comes from the same localStorage key
 * used by the rest of the app.
 */

import { AUTH_TOKEN_KEY } from "@/components/ui/nav-config";
import { sessionExpiredError } from "@/lib/session-expired";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

export type AnalyticsDays = 7 | 30 | 90;

export type AnalyticsWindow = {
  days: number;
  /** Inclusive lower bound, ISO-8601. Serialised from `from_` on the backend. */
  from: string;
  to: string;
};

export type AnalyticsTotals = {
  questions: number;
  answers: number;
  distinct_students: number;
  enrolled_students: number;
  web_fallback_answers: number;
};

export type QuestionPoint = {
  /** Calendar day, `YYYY-MM-DD`. */
  date: string;
  questions: number;
  answers: number;
};

export type AnswerQuality = {
  helpful: number;
  not_helpful: number;
  no_feedback: number;
  helpful_rate: number;
};

export type ClassAnalytics = {
  class_id: string;
  generated_at: string;
  window: AnalyticsWindow;
  is_empty: boolean;
  totals: AnalyticsTotals;
  questions_over_time: { granularity: "day"; points: QuestionPoint[] };
  answer_quality: AnswerQuality;
};

function token(): string | null {
  return typeof window === "undefined" ? null : window.localStorage.getItem(AUTH_TOKEN_KEY);
}

async function responseError(response: Response): Promise<Error & { detail?: unknown }> {
  if (response.status === 401) return sessionExpiredError();
  const body = await response.json().catch(() => ({}));
  const detail = (body as { detail?: unknown }).detail;
  const message =
    typeof detail === "string" ? detail : `Request failed with status ${response.status}`;
  const error = new Error(message) as Error & { detail?: unknown };
  error.detail = detail;
  return error;
}

async function request<T>(path: string): Promise<T> {
  const authToken = token();
  const response = await fetch(`${API_URL}${path}`, {
    headers: authToken ? { Authorization: `Bearer ${authToken}` } : undefined,
  });

  if (!response.ok) {
    throw await responseError(response);
  }
  return (await response.json()) as T;
}

export const analyticsApi = {
  getClassAnalytics(classId: string, days: AnalyticsDays = 30): Promise<ClassAnalytics> {
    return request<ClassAnalytics>(
      `/api/classes/${encodeURIComponent(classId)}/analytics?days=${days}`,
    );
  },
};
