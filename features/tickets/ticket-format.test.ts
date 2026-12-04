import { describe, expect, it } from "vitest";
import {
  applyFormat,
  detectActiveFormats,
  insertLink,
  isInlineMarkActive,
  toggleInlineMark,
  toggleLinePrefix,
} from "./ticket-format";

describe("toggleInlineMark", () => {
  it("wraps a selection and keeps it selected", () => {
    expect(toggleInlineMark("hello world", 0, 5, "bold")).toEqual({
      value: "**hello** world",
      start: 2,
      end: 7,
    });
  });

  it("stacks bold and italic on the same text", () => {
    const bold = toggleInlineMark("hello", 0, 5, "bold");
    const both = toggleInlineMark(bold.value, bold.start, bold.end, "italic");
    expect(both.value).toBe("***hello***");
  });

  it("uses the word under the caret when nothing is selected", () => {
    const bold = toggleInlineMark("say hello now", 5, 5, "bold");
    expect(bold.value).toBe("say **hello** now");

    const both = toggleInlineMark(bold.value, bold.start, bold.end, "italic");
    expect(both.value).toBe("say ***hello*** now");
  });

  it("stacks a highlight on top of bold", () => {
    const bold = toggleInlineMark("hello", 0, 5, "bold");
    const both = toggleInlineMark(bold.value, bold.start, bold.end, "highlight");
    expect(both.value).toBe("**==hello==**");
  });

  it("removes only one mark from a nested stack", () => {
    expect(toggleInlineMark("**==hello==**", 4, 9, "bold").value).toBe("==hello==");
    expect(toggleInlineMark("**==hello==**", 4, 9, "highlight").value).toBe("**hello**");
    expect(toggleInlineMark("==**hello**==", 4, 9, "bold").value).toBe("==hello==");
  });

  it("toggles a mark back off", () => {
    expect(toggleInlineMark("**hello**", 2, 7, "bold")).toEqual({
      value: "hello",
      start: 0,
      end: 5,
    });
  });

  it("removes only bold from bold+italic", () => {
    expect(toggleInlineMark("***hello***", 3, 8, "bold").value).toBe("*hello*");
    expect(toggleInlineMark("***hello***", 3, 8, "italic").value).toBe("**hello**");
  });

  it("inserts an empty pair when the caret sits on whitespace", () => {
    expect(toggleInlineMark("hello ", 6, 6, "underline")).toEqual({
      value: "hello ____",
      start: 8,
      end: 8,
    });
  });
});

describe("isInlineMarkActive", () => {
  it("does not report bold text as italic", () => {
    expect(isInlineMarkActive("**hello**", 2, 7, "bold")).toBe(true);
    expect(isInlineMarkActive("**hello**", 2, 7, "italic")).toBe(false);
  });

  it("reports both marks on triple stars", () => {
    expect(isInlineMarkActive("***hello***", 3, 8, "bold")).toBe(true);
    expect(isInlineMarkActive("***hello***", 3, 8, "italic")).toBe(true);
  });

  it("reports stacked marks around nested markers", () => {
    expect(isInlineMarkActive("**==hello==**", 4, 9, "bold")).toBe(true);
    expect(isInlineMarkActive("**==hello==**", 4, 9, "highlight")).toBe(true);
    expect(isInlineMarkActive("**==hello==**", 4, 9, "italic")).toBe(false);
    expect(isInlineMarkActive("==**hello**==", 4, 9, "bold")).toBe(true);
    expect(isInlineMarkActive("==**hello**==", 4, 9, "highlight")).toBe(true);
  });
});

describe("toggleLinePrefix", () => {
  it("prefixes every selected line and renumbers ordered lists", () => {
    const edit = toggleLinePrefix("first\nsecond", 0, 12, "ordered");
    expect(edit.value).toBe("1. first\n2. second");
  });

  it("removes the prefix from every selected line", () => {
    const edit = toggleLinePrefix("- one\n- two", 0, 9, "bullets");
    expect(edit.value).toBe("one\ntwo");
  });

  it("toggles a quote on and off", () => {
    const on = toggleLinePrefix("note", 0, 4, "quote");
    expect(on.value).toBe("> note");
    expect(toggleLinePrefix(on.value, 0, on.value.length, "quote").value).toBe("note");
  });
});

describe("detectActiveFormats", () => {
  it("lists inline marks and block prefixes at the caret", () => {
    expect(detectActiveFormats("**bold**", 3, 3)).toContain("bold");
    expect(detectActiveFormats("- item", 3, 3)).toContain("bullets");
    expect(detectActiveFormats("plain", 2, 2)).toEqual([]);
  });
});

describe("applyFormat", () => {
  it("inserts a link and selects the url placeholder", () => {
    const edit = insertLink("see docs", 4, 8);
    expect(edit.value).toBe("see [docs](https://)");
    expect(edit.value.slice(edit.start, edit.end)).toBe("https://");
  });

  it("routes block actions through the line toggle", () => {
    expect(applyFormat("a\nb", 0, 3, "bullets")?.value).toBe("- a\n- b");
  });
});
