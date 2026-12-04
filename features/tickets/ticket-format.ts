/**
 * Formatting model for the ticket reply composer.
 *
 * The reply box stores plain text with a small markdown subset, so every
 * toolbar button is a *toggle* over the current selection instead of a blind
 * insert. That is what lets a user stack formats (`***bold italic***`,
 * `__~~underline strike~~__`, ...) and turn a single one back off without
 * retyping the markers.
 */

import {
  INLINE_MARKERS,
  detectMarkStates,
  isMarkActive,
  toggleMark,
  type InlineMarkId,
  type TextEdit,
} from "@/lib/inline-marks";
import {
  LINE_PREFIXES,
  isLinePrefixActive,
  toggleLinePrefix,
  type LinePrefixId,
} from "@/lib/line-prefixes";

export { INLINE_MARKERS, type InlineMarkId, type TextEdit };
export {
  LINE_PREFIXES,
  isLinePrefixActive,
  toggleLinePrefix,
  type LinePrefixId,
};

export type FormatId = InlineMarkId | LinePrefixId;

function isInlineMark(id: string): id is InlineMarkId {
  return Object.prototype.hasOwnProperty.call(INLINE_MARKERS, id);
}

function isLinePrefix(id: string): id is LinePrefixId {
  return Object.prototype.hasOwnProperty.call(LINE_PREFIXES, id);
}

export function isInlineMarkActive(
  value: string,
  start: number,
  end: number,
  id: InlineMarkId,
): boolean {
  return isMarkActive(value, start, end, id);
}

export function toggleInlineMark(
  value: string,
  start: number,
  end: number,
  id: InlineMarkId,
): TextEdit {
  return toggleMark(value, start, end, id);
}

/** Wraps the selection in a markdown link and selects the URL placeholder. */
export function insertLink(value: string, start: number, end: number): TextEdit {
  const label = value.slice(start, end);
  const inserted = `[${label}](https://)`;
  const urlStart = start + label.length + 3;
  return {
    value: value.slice(0, start) + inserted + value.slice(end),
    start: urlStart,
    end: urlStart + "https://".length,
  };
}

export function insertDivider(value: string, start: number, end: number): TextEdit {
  const inserted = "\n---\n";
  return {
    value: value.slice(0, start) + inserted + value.slice(end),
    start: start + inserted.length,
    end: start + inserted.length,
  };
}

/** Applies any toolbar action to the text and returns the resulting edit. */
export function applyFormat(
  value: string,
  start: number,
  end: number,
  id: string,
): TextEdit | null {
  if (isInlineMark(id)) return toggleInlineMark(value, start, end, id);
  if (isLinePrefix(id)) return toggleLinePrefix(value, start, end, id);
  if (id === "link") return insertLink(value, start, end);
  if (id === "divider") return insertDivider(value, start, end);
  return null;
}

/** Every toolbar action currently applied at the caret/selection. */
export function detectActiveFormats(value: string, start: number, end: number): string[] {
  const active: string[] = detectMarkStates(
    value,
    start,
    end,
    Object.keys(INLINE_MARKERS) as InlineMarkId[],
  );
  (Object.keys(LINE_PREFIXES) as LinePrefixId[]).forEach((id) => {
    if (isLinePrefixActive(value, start, end, id)) active.push(id);
  });
  return active;
}
