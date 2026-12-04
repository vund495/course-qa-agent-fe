import type { TextEdit } from "./inline-marks";

/**
 * Line-level toolbar actions shared by the ticket composer and the
 * `MarkdownEditor`: quote, bullet and numbered lists.
 *
 * They work on whole lines and toggle, so pressing "Bullet list" twice returns
 * the paragraph to plain text instead of stacking `- - ` markers. Numbered
 * lists are renumbered 1, 2, 3... every time the prefix is applied, and
 * switching between list kinds replaces the old prefix instead of nesting it.
 */

export type LinePrefixId = "quote" | "ordered" | "bullets";

export const LINE_PREFIXES: Record<LinePrefixId, string> = {
  quote: "> ",
  ordered: "1. ",
  bullets: "- ",
};

const PREFIX_PATTERNS: Record<LinePrefixId, RegExp> = {
  quote: /^> /,
  ordered: /^\d+\.\s/,
  bullets: /^[-*+] /,
};

/** First character of the first selected line through the last selected line. */
function lineRange(value: string, start: number, end: number): [number, number] {
  const from = value.lastIndexOf("\n", Math.max(0, start - 1)) + 1;
  const found = value.indexOf("\n", end);
  return [from, found === -1 ? value.length : found];
}

/** Removes the other list kinds so a bullet list can become a numbered one. */
function stripOtherPrefixes(line: string, keep: LinePrefixId): string {
  let next = line;
  (Object.keys(PREFIX_PATTERNS) as LinePrefixId[]).forEach((id) => {
    if (id === keep) return;
    while (PREFIX_PATTERNS[id].test(next)) {
      next = next.replace(PREFIX_PATTERNS[id], "");
    }
  });
  return next;
}

export function isLinePrefixActive(
  value: string,
  start: number,
  end: number,
  id: LinePrefixId,
): boolean {
  const [from, to] = lineRange(value, start, end);
  const pattern = PREFIX_PATTERNS[id];
  const lines = value
    .slice(from, to)
    .split("\n")
    .filter((line) => line.trim());
  // An empty block is not a list; otherwise blank lines would hide the state
  // of the lines that do carry a prefix.
  return lines.length > 0 && lines.every((line) => pattern.test(line));
}

export function toggleLinePrefix(
  value: string,
  start: number,
  end: number,
  id: LinePrefixId,
): TextEdit {
  const [from, to] = lineRange(value, start, end);
  const lines = value.slice(from, to).split("\n");
  const active = isLinePrefixActive(value, start, end, id);
  const pattern = PREFIX_PATTERNS[id];

  let counter = 0;
  const nextLines = lines.map((line) => {
    if (active) return line.replace(pattern, "");
    const cleaned = stripOtherPrefixes(line, id);
    if (!cleaned.trim()) return cleaned;
    if (id === "ordered") {
      counter += 1;
      return `${counter}. ${cleaned.replace(pattern, "")}`;
    }
    if (pattern.test(cleaned)) return cleaned;
    return `${LINE_PREFIXES[id]}${cleaned}`;
  });

  const nextBlock = nextLines.join("\n");
  return {
    value: value.slice(0, from) + nextBlock + value.slice(to),
    start: from,
    end: from + nextBlock.length,
  };
}
