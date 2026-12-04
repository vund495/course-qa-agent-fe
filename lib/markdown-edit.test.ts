import { describe, expect, it } from "vitest";
import { applyMarkdownFormat, detectMarkdownFormats } from "./markdown-edit";

describe("applyMarkdownFormat inline marks", () => {
  it("wraps a selection in bold markers", () => {
    expect(applyMarkdownFormat({ value: "hello", start: 0, end: 5 }, "bold")).toEqual({
      value: "**hello**",
      start: 2,
      end: 7,
    });
  });

  it("inserts a bold placeholder when nothing is selected", () => {
    expect(applyMarkdownFormat({ value: "", start: 0, end: 0 }, "bold")).toEqual({
      value: "**bold text**",
      start: 2,
      end: 11,
    });
  });

  it("formats the word under the caret instead of inserting a placeholder", () => {
    expect(
      applyMarkdownFormat({ value: "say hello now", start: 5, end: 5 }, "bold"),
    ).toEqual({
      value: "say **hello** now",
      start: 6,
      end: 11,
    });
  });

  it("stacks bold and italic on the same text", () => {
    const bold = applyMarkdownFormat({ value: "hello", start: 0, end: 5 }, "bold");
    const both = applyMarkdownFormat(
      { value: bold.value, start: bold.start, end: bold.end },
      "italic",
    );
    expect(both.value).toBe("***hello***");
  });

  it("toggles bold back off instead of stacking markers", () => {
    expect(
      applyMarkdownFormat({ value: "**hello**", start: 2, end: 7 }, "bold"),
    ).toEqual({
      value: "hello",
      start: 0,
      end: 5,
    });
  });

  it("removes only italic from bold+italic", () => {
    expect(
      applyMarkdownFormat({ value: "***hello***", start: 3, end: 8 }, "italic").value,
    ).toBe("**hello**");
    expect(
      applyMarkdownFormat({ value: "***hello***", start: 3, end: 8 }, "bold").value,
    ).toBe("*hello*");
  });
});

describe("applyMarkdownFormat line prefixes", () => {
  it("prefixes the current line with a heading marker", () => {
    expect(
      applyMarkdownFormat({ value: "Title\nBody", start: 2, end: 2 }, "heading"),
    ).toEqual({
      value: "## Title\nBody",
      start: 5,
      end: 5,
    });
  });

  it("toggles the heading back off", () => {
    expect(
      applyMarkdownFormat({ value: "## Title\nBody", start: 5, end: 5 }, "heading"),
    ).toEqual({
      value: "Title\nBody",
      start: 2,
      end: 2,
    });
  });

  it("prefixes every selected line for a bullet list", () => {
    expect(
      applyMarkdownFormat({ value: "one\ntwo", start: 0, end: 7 }, "bullet"),
    ).toEqual({
      value: "- one\n- two",
      start: 0,
      end: 11,
    });
  });

  it("numbers every selected line for an ordered list", () => {
    expect(
      applyMarkdownFormat({ value: "first\nsecond\nthird", start: 0, end: 18 }, "ordered")
        .value,
    ).toBe("1. first\n2. second\n3. third");
  });

  it("does not double-prefix lines that already have a bullet", () => {
    expect(
      applyMarkdownFormat({ value: "- one\ntwo", start: 0, end: 9 }, "bullet").value,
    ).toBe("- one\n- two");
  });

  it("toggles a bullet list back off", () => {
    expect(
      applyMarkdownFormat({ value: "- one\n- two", start: 0, end: 11 }, "bullet").value,
    ).toBe("one\ntwo");
  });

  it("toggles a numbered list back off", () => {
    expect(
      applyMarkdownFormat({ value: "1. one\n2. two", start: 0, end: 15 }, "ordered").value,
    ).toBe("one\ntwo");
  });

  it("switches a bullet list to numbers", () => {
    const bullets = applyMarkdownFormat(
      { value: "one\ntwo", start: 0, end: 7 },
      "bullet",
    );
    const ordered = applyMarkdownFormat(
      { value: bullets.value, start: bullets.start, end: bullets.end },
      "ordered",
    );
    expect(ordered.value).toBe("1. one\n2. two");
  });
});

describe("applyMarkdownFormat links", () => {
  it("wraps a selection as a link and selects the URL", () => {
    expect(applyMarkdownFormat({ value: "docs", start: 0, end: 4 }, "link")).toEqual({
      value: "[docs](https://)",
      start: 7,
      end: 15,
    });
  });
});

describe("detectMarkdownFormats", () => {
  it("reports stacked inline marks", () => {
    expect(detectMarkdownFormats({ value: "***hello***", start: 3, end: 8 })).toEqual([
      "bold",
      "italic",
    ]);
    expect(detectMarkdownFormats({ value: "**hello**", start: 2, end: 7 })).toEqual([
      "bold",
    ]);
  });

  it("reports list prefixes at the caret", () => {
    expect(detectMarkdownFormats({ value: "- item", start: 3, end: 3 })).toEqual([
      "bullet",
    ]);
    expect(detectMarkdownFormats({ value: "1. item", start: 4, end: 4 })).toEqual([
      "ordered",
    ]);
    expect(detectMarkdownFormats({ value: "## Title", start: 5, end: 5 })).toEqual([
      "heading",
    ]);
    expect(detectMarkdownFormats({ value: "plain", start: 2, end: 2 })).toEqual([]);
  });
});
