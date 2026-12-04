import {
  INLINE_MARKERS,
  detectMarkStates,
  resolveMarkTarget,
  toggleMark,
  type InlineMarkId,
} from "./inline-marks";
import { isLinePrefixActive, toggleLinePrefix } from "./line-prefixes";

export type MarkdownFormat = "bold" | "italic" | "heading" | "bullet" | "ordered" | "link";

type EditInput = {
  value: string;
  start: number;
  end: number;
};

type EditResult = {
  value: string;
  start: number;
  end: number;
};

/** Formats that wrap text instead of prefixing a line. */
const INLINE_FORMATS = ["bold", "italic"] as const;

type InlineFormat = (typeof INLINE_FORMATS)[number];

const HEADING_PREFIX = /^#{1,6}\s/;

/** Text offered when there is nothing to wrap, so the user can type over it. */
const PLACEHOLDERS: Record<InlineFormat, string> = {
  bold: "bold text",
  italic: "italic text",
};

function wrapSelection(
  input: EditInput,
  prefix: string,
  suffix: string,
  placeholder: string,
): EditResult {
  const selected = input.value.slice(input.start, input.end);
  const inner = selected || placeholder;
  const value =
    input.value.slice(0, input.start) +
    prefix +
    inner +
    suffix +
    input.value.slice(input.end);
  const start = input.start + prefix.length;
  return { value, start, end: start + inner.length };
}

/**
 * Bold/italic are toggles: a selection (or the word under the caret) that is
 * already wrapped loses just that marker, otherwise it gains it. That is what
 * makes `**bold**` + italic become `***bold italic***` and lets the same
 * button undo itself instead of stacking `****` markers.
 */
function toggleInline(input: EditInput, format: InlineFormat): EditResult {
  const [from, to] = resolveMarkTarget(input.value, input.start, input.end);
  if (from === to) {
    const marker = INLINE_MARKERS[format];
    return wrapSelection(
      { value: input.value, start: from, end: to },
      marker,
      marker,
      PLACEHOLDERS[format],
    );
  }
  return toggleMark(input.value, input.start, input.end, format);
}

function prefixCurrentLine(input: EditInput, prefix: string): EditResult {
  const lineStart = input.value.lastIndexOf("\n", input.start - 1) + 1;
  const value = input.value.slice(0, lineStart) + prefix + input.value.slice(lineStart);
  return {
    value,
    start: input.start + prefix.length,
    end: input.end + prefix.length,
  };
}

function lineTextAt(value: string, index: number): { start: number; text: string } {
  const start = value.lastIndexOf("\n", Math.max(0, index - 1)) + 1;
  const found = value.indexOf("\n", index);
  return { start, text: value.slice(start, found === -1 ? value.length : found) };
}

/** Heading is a toggle too: a line that already starts with `#` loses it. */
function toggleHeading(input: EditInput): EditResult {
  const { start: lineStart, text } = lineTextAt(input.value, input.start);
  const existing = HEADING_PREFIX.exec(text);
  if (!existing) return prefixCurrentLine(input, "## ");
  const shift = existing[0].length;
  const lineEnd = lineStart + text.length;
  return {
    value: input.value.slice(0, lineStart) + text.slice(shift) + input.value.slice(lineEnd),
    start: Math.max(lineStart, input.start - shift),
    end: Math.max(lineStart, input.end - shift),
  };
}

function insertLink(input: EditInput): EditResult {
  const selected = input.value.slice(input.start, input.end);
  const label = selected || "link text";
  const url = "https://";
  const value =
    input.value.slice(0, input.start) +
    `[${label}](${url})` +
    input.value.slice(input.end);
  const start = input.start + label.length + 3;
  return { value, start, end: start + url.length };
}

export function applyMarkdownFormat(
  input: EditInput,
  format: MarkdownFormat,
): EditResult {
  switch (format) {
    case "bold":
      return toggleInline(input, "bold");
    case "italic":
      return toggleInline(input, "italic");
    case "heading":
      return toggleHeading(input);
    case "bullet":
      return toggleLinePrefix(input.value, input.start, input.end, "bullets");
    case "ordered":
      return toggleLinePrefix(input.value, input.start, input.end, "ordered");
    case "link":
      return insertLink(input);
    default:
      return input;
  }
}

/**
 * Toolbar state for the caret/selection: inline marks plus the list prefixes,
 * which are toggles too, so the buttons can show when they are applied.
 */
export function detectMarkdownFormats(input: EditInput): MarkdownFormat[] {
  const formats = detectMarkStates(
    input.value,
    input.start,
    input.end,
    INLINE_FORMATS as readonly InlineMarkId[],
  ) as MarkdownFormat[];
  if (isLinePrefixActive(input.value, input.start, input.end, "bullets")) {
    formats.push("bullet");
  }
  if (isLinePrefixActive(input.value, input.start, input.end, "ordered")) {
    formats.push("ordered");
  }
  if (HEADING_PREFIX.test(lineTextAt(input.value, input.start).text)) {
    formats.push("heading");
  }
  return formats;
}
