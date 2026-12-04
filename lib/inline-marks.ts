/**
 * Shared inline-mark model for the plain-text composers: the ticket reply box
 * and the `MarkdownEditor` used by class settings.
 *
 * Both editors store a small markdown subset instead of HTML, so a toolbar
 * button has to be a *toggle* over the current selection: wrap the target when
 * the mark is off, unwrap just that mark when it is on. Reading the whole run
 * of marker characters on each side (`**==` / `==**`) is what lets nested
 * marks such as `***bold italic***` be detected and removed one at a time.
 */

export type InlineMarkId =
  | "bold"
  | "italic"
  | "underline"
  | "strike"
  | "highlight"
  | "code";

export const INLINE_MARKERS: Record<InlineMarkId, string> = {
  bold: "**",
  italic: "*",
  underline: "__",
  strike: "~~",
  highlight: "==",
  code: "`",
};

export type TextEdit = { value: string; start: number; end: number };

/** Characters that end a "word" when the caret has no selection. */
const WORD_BREAK = /[\s*_~`[\]()=]/;

const SHELL_CHARS = new Set(["*", "_", "~", "=", "`"]);

type ShellToken = { mark: string; length: number };

type Shell = { start: number; tokens: ShellToken[] };

function wordRangeAt(value: string, caret: number): [number, number] {
  let start = caret;
  let end = caret;
  while (start > 0 && !WORD_BREAK.test(value[start - 1])) start -= 1;
  while (end < value.length && !WORD_BREAK.test(value[end])) end += 1;
  return [start, end];
}

/**
 * Expands a collapsed caret to the word it sits in, so "make this bold" works
 * without selecting first. A caret on whitespace stays collapsed.
 */
export function resolveMarkTarget(
  value: string,
  start: number,
  end: number,
): [number, number] {
  if (start !== end) return [start, end];
  const [wordStart, wordEnd] = wordRangeAt(value, start);
  return wordStart === wordEnd ? [start, end] : [wordStart, wordEnd];
}

/** Splits a run of marker characters into the marks it contains. */
function tokenizeShell(shell: string): ShellToken[] {
  const tokens: ShellToken[] = [];
  let cursor = 0;
  while (cursor < shell.length) {
    const pair = shell.slice(cursor, cursor + 2);
    if (pair === "**" || pair === "__" || pair === "~~" || pair === "==") {
      tokens.push({ mark: pair, length: 2 });
      cursor += 2;
      continue;
    }
    tokens.push({ mark: shell[cursor], length: 1 });
    cursor += 1;
  }
  return tokens;
}

function offsetOf(tokens: ShellToken[], index: number): number {
  return tokens.slice(0, index).reduce((sum, token) => sum + token.length, 0);
}

/** Marker run immediately before `index`, e.g. `**==` for `**==text`. */
function leftShell(value: string, index: number): Shell {
  let start = index;
  while (start > 0 && SHELL_CHARS.has(value[start - 1])) start -= 1;
  return { start, tokens: tokenizeShell(value.slice(start, index)) };
}

/** Marker run immediately after `index`, e.g. `==**` for `text==**`. */
function rightShell(value: string, index: number): Shell {
  let end = index;
  while (end < value.length && SHELL_CHARS.has(value[end])) end += 1;
  return { start: index, tokens: tokenizeShell(value.slice(index, end)) };
}

export function isMarkActive(
  value: string,
  start: number,
  end: number,
  id: InlineMarkId,
): boolean {
  const [from, to] = resolveMarkTarget(value, start, end);
  if (from >= to) return false;
  const marker = INLINE_MARKERS[id];
  const left = leftShell(value, from);
  const right = rightShell(value, to);
  return (
    left.tokens.some((token) => token.mark === marker) &&
    right.tokens.some((token) => token.mark === marker)
  );
}

export function toggleMark(
  value: string,
  start: number,
  end: number,
  id: InlineMarkId,
): TextEdit {
  const marker = INLINE_MARKERS[id];
  const [from, to] = resolveMarkTarget(value, start, end);

  if (isMarkActive(value, from, to, id)) {
    const left = leftShell(value, from);
    const right = rightShell(value, to);
    const leftIndex = left.tokens.findIndex((token) => token.mark === marker);
    const rightIndex = right.tokens.findIndex((token) => token.mark === marker);
    if (leftIndex !== -1 && rightIndex !== -1) {
      const removeFrom = left.start + offsetOf(left.tokens, leftIndex);
      const removeTo = to + offsetOf(right.tokens, rightIndex);
      const next =
        value.slice(0, removeFrom) +
        value.slice(removeFrom + marker.length, removeTo) +
        value.slice(removeTo + marker.length);
      return { value: next, start: from - marker.length, end: to - marker.length };
    }
  }

  if (from === to) {
    return {
      value: value.slice(0, from) + marker + marker + value.slice(from),
      start: from + marker.length,
      end: from + marker.length,
    };
  }

  return {
    value: value.slice(0, from) + marker + value.slice(from, to) + marker + value.slice(to),
    start: from + marker.length,
    end: to + marker.length,
  };
}

/** Which of `ids` currently wrap the caret/selection. */
export function detectMarkStates(
  value: string,
  start: number,
  end: number,
  ids: readonly InlineMarkId[],
): InlineMarkId[] {
  return ids.filter((id) => isMarkActive(value, start, end, id));
}
