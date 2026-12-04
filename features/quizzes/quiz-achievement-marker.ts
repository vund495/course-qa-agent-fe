/**
 * AI-205 achievement-card handoff marker.
 *
 * The marker only records that a just-submitted attempt may deserve the
 * congratulation card. It is scoped by authenticated user + attempt, survives
 * the player -> canonical result redirect, and is consumed once. It never
 * stores tokens, answers, names or other PII.
 *
 * Every access to `window.sessionStorage` is inside a try/catch: browsers may
 * throw a SecurityError from the getter itself (not only from getItem/setItem)
 * when storage is denied.
 */
const PREFIX = "qa.ai205.achievement";

function withStorage<T>(action: (storage: Storage) => T, fallback: T): T {
  try {
    if (typeof window === "undefined") return fallback;
    return action(window.sessionStorage);
  } catch {
    return fallback;
  }
}

function keyFor(userId: string, attemptId: string): string {
  return `${PREFIX}:${userId}:${attemptId}`;
}

function pendingAttemptKey(attemptId: string): string {
  return `${PREFIX}:pending-attempt:${attemptId}`;
}

export function markQuizAchievementPending(userId: string, attemptId: string): void {
  withStorage((storage) => {
    storage.setItem(keyFor(userId, attemptId), "1");
  }, undefined);
}

export function hasQuizAchievementPending(userId: string, attemptId: string): boolean {
  return withStorage(
    (storage) => storage.getItem(keyFor(userId, attemptId)) === "1",
    false,
  );
}

export function consumeQuizAchievementPending(userId: string, attemptId: string): boolean {
  return withStorage((storage) => {
    const key = keyFor(userId, attemptId);
    const pending = storage.getItem(key) === "1";
    if (pending) storage.removeItem(key);
    return pending;
  }, false);
}

/**
 * Attempt-only handoff for the case where the player submits before the
 * authenticated profile has loaded. The result page promotes this to a
 * user-scoped marker only after it has verified `result.student_id` equals the
 * current profile, so ownership is still enforced before anything is shown.
 */
export function markQuizAchievementPendingAttempt(attemptId: string): void {
  withStorage((storage) => {
    storage.setItem(pendingAttemptKey(attemptId), "1");
  }, undefined);
}

export function hasQuizAchievementPendingAttempt(attemptId: string): boolean {
  return withStorage(
    (storage) => storage.getItem(pendingAttemptKey(attemptId)) === "1",
    false,
  );
}

export function consumeQuizAchievementPendingAttempt(attemptId: string): boolean {
  return withStorage((storage) => {
    const key = pendingAttemptKey(attemptId);
    const pending = storage.getItem(key) === "1";
    if (pending) storage.removeItem(key);
    return pending;
  }, false);
}
