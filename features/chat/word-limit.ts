/**
 * Word-count bounds for a student question (AI-141).
 *
 * Mirrors `app/core/word_limit.py` on the backend so the hint the composer
 * shows and the 422 the API returns always agree. Counting is by words, not
 * characters, so Vietnamese and English behave the same: a Vietnamese question
 * packs the same meaning into fewer characters and must not be rejected early.
 *
 * Keep the two in step: whitespace-separated tokens, trimmed, empty ignored.
 */

export const DEFAULT_MIN_WORDS = 3;
export const DEFAULT_MAX_WORDS = 200;

export type WordLimits = { min: number; max: number };

export type WordCheck =
  | { state: 'ok'; words: number }
  | { state: 'too-few'; words: number; missing: number }
  | { state: 'too-many'; words: number; excess: number };

/** Count whitespace-separated words, ignoring leading/trailing space. */
export function countWords(text: string): number {
  const trimmed = text.trim();
  return trimmed ? trimmed.split(/\s+/).length : 0;
}

/** Classify the question against the bounds. */
export function checkWordCount(text: string, limits: WordLimits): WordCheck {
  const words = countWords(text);
  if (words < limits.min) {
    return { state: 'too-few', words, missing: limits.min - words };
  }
  if (words > limits.max) {
    return { state: 'too-many', words, excess: words - limits.max };
  }
  return { state: 'ok', words };
}

/**
 * The hint shown under the composer, or null when the question is acceptable
 * or still empty (an empty box should not nag the student before they type).
 */
export function wordHint(text: string, limits: WordLimits): string | null {
  const check = checkWordCount(text, limits);
  if (check.state === 'too-few') {
    if (check.words === 0) return null;
    const noun = check.missing === 1 ? 'word' : 'words';
    return `Add ${check.missing} more ${noun} to send (${check.words}/${limits.min}).`;
  }
  if (check.state === 'too-many') {
    const noun = check.excess === 1 ? 'word' : 'words';
    return `Too long by ${check.excess} ${noun} (${check.words}/${limits.max}).`;
  }
  return null;
}
