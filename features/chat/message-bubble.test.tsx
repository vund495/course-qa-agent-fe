import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { MessageBubble } from "./message-bubble";
import type { ChatCitation } from "@/lib/sse";

const ERROR_TEXT = "The answer could not be generated. Please try again.";

function render(props: Partial<React.ComponentProps<typeof MessageBubble>> = {}) {
  return renderToStaticMarkup(
    React.createElement(MessageBubble, {
      role: "ai",
      content: ERROR_TEXT,
      renderMarkdown: false,
      ...props,
    })
  );
}

describe("MessageBubble curriculum footer", () => {
  const dsa = (index: number, page: number, section: string): ChatCitation => ({
    index,
    kind: "curriculum",
    title: "Dsa.pdf",
    url: null,
    snippet: "Passage",
    documentId: "doc-dsa",
    page,
    pages: [page],
    pageLabel: String(page),
    section,
    indexes: [index],
    highlights: [],
  });

  it("keeps the original horizontal Course Materials chips", () => {
    const html = render({
      content: "Answer",
      citations: [
        dsa(1, 12, "Dsa.pdf > 1.1 Introduction"),
        dsa(2, 12, "Dsa.pdf > 1.2 Abstract Data Types"),
        {
          index: 3,
          kind: "internet",
          title: "Web Docs",
          url: "https://example.com/docs",
          snippet: "Web snippet",
          documentId: null,
          page: null,
          indexes: [3],
          highlights: [],
        },
      ],
    });

    expect(html).toContain("Course Materials");
    expect(html).toContain('aria-label="Course Materials"');
    expect(html).toContain("flex flex-wrap gap-2");
    expect(html).toContain("[1]");
    expect(html).toContain("[2]");
    expect(html).toContain("1.1 Introduction");
    expect(html).toContain("1.2 Abstract Data Types");
    expect(html).toContain("Web Sources");
    expect(html).toContain("Web Docs");
    expect(html).not.toContain("Nguồn tài liệu");
  });

  it("hides syllabus spreadsheet chips but keeps material and web citations", () => {
    const html = render({
      content: "Answer",
      citations: [
        {
          index: 1,
          kind: "curriculum",
          title: "Syllabus_Fall.xlsx",
          url: null,
          snippet: "",
          documentId: "doc-syllabus",
          page: null,
          indexes: [1],
          highlights: [],
        },
        {
          index: 2,
          kind: "curriculum",
          title: "Course Syllabus.pdf",
          url: null,
          snippet: "",
          documentId: "doc-syllabus-pdf",
          page: 1,
          indexes: [2],
          highlights: [],
        },
        dsa(3, 12, "Dsa.pdf > 1.1 Introduction"),
        {
          index: 4,
          kind: "internet",
          title: "Web Docs",
          url: "https://example.com/docs",
          snippet: "Web snippet",
          documentId: null,
          page: null,
          indexes: [4],
          highlights: [],
        },
        {
          index: 5,
          kind: "internet",
          title: "Syllabus Notes",
          url: "https://example.com/syllabus-notes",
          snippet: "Web syllabus notes",
          documentId: null,
          page: null,
          indexes: [5],
          highlights: [],
        },
      ],
    });

    expect(html).not.toContain("Syllabus_Fall");
    expect(html).not.toContain("Course Syllabus");
    expect(html).not.toContain("[1]");
    expect(html).not.toContain("[2]");
    expect(html).toContain("Course Materials");
    expect(html).toContain("1.1 Introduction");
    expect(html).toContain("[3]");
    expect(html).toContain("Web Sources");
    expect(html).toContain("Web Docs");
    expect(html).toContain("Syllabus Notes");
    expect(html).toContain("[4]");
    expect(html).toContain("[5]");
  });

  it("keeps a syllabus spreadsheet visible when its URL wins before the syllabus route", () => {
    const html = render({
      content: "Answer",
      citations: [
        {
          index: 1,
          kind: "curriculum",
          title: "Syllabus.xlsx",
          url: "https://example.com/syllabus.xlsx",
          snippet: "",
          documentId: "doc-syllabus-url",
          page: null,
          indexes: [1],
          highlights: [],
        },
        {
          index: 2,
          kind: "curriculum",
          title: "Syllabus_NoUrl.xlsx",
          url: null,
          snippet: "",
          documentId: "doc-syllabus-nourl",
          page: null,
          indexes: [2],
          highlights: [],
        },
        dsa(3, 12, "Dsa.pdf > 1.1 Introduction"),
        {
          index: 4,
          kind: "internet",
          title: "Web Docs",
          url: "https://example.com/docs",
          snippet: "Web snippet",
          documentId: null,
          page: null,
          indexes: [4],
          highlights: [],
        },
      ],
    });

    // The URL branch wins in CitationChip, so this chip must stay visible.
    expect(html).toContain("Syllabus");
    expect(html).not.toContain("Syllabus_NoUrl");
    expect(html).toContain("Course Materials");
    expect(html).toContain("1.1 Introduction");
    expect(html).toContain("Web Sources");
    expect(html).toContain("Web Docs");
  });

  it("renders no empty citation section when only syllabus chips exist", () => {
    const html = render({
      content: "Answer",
      citations: [
        {
          index: 1,
          kind: "curriculum",
          title: "Syllabus_Fall.xlsx",
          url: null,
          snippet: "",
          documentId: "doc-syllabus",
          page: null,
          indexes: [1],
          highlights: [],
        },
      ],
    });

    expect(html).not.toContain("Syllabus_Fall");
    expect(html).not.toContain("Course Materials");
    expect(html).not.toContain("Web Sources");
    expect(html).not.toContain("border-t border-[#F0F0F0]");
  });
});

describe("MessageBubble error retry", () => {
  it("offers a retry action on an error bubble", () => {
    const html = render({ isError: true, onRetry: vi.fn() });

    expect(html).toContain(ERROR_TEXT);
    expect(html).toContain('aria-label="Retry question"');
  });

  it("omits the retry action when no handler is wired", () => {
    const html = render({ isError: true });

    expect(html).toContain(ERROR_TEXT);
    expect(html).not.toContain('aria-label="Retry question"');
  });

  it("never shows a retry action on a successful answer", () => {
    const html = render({ content: "Here is the answer.", onRetry: vi.fn() });

    expect(html).not.toContain('aria-label="Retry question"');
  });

  it("hides the reasoning trace on an error bubble", () => {
    const html = render({
      isError: true,
      onRetry: vi.fn(),
      trace: ["Searching class materials", "Synthesizing answer"],
      traceCompleted: false,
    });

    expect(html).not.toContain("Thought process");
    expect(html).toContain('aria-label="Retry question"');
  });

  it("keeps the response time visible after the answer completes", () => {
    const html = render({ content: "Here is the answer.", thinkingMs: 4300 });

    expect(html).toContain("Thought for 4.3s");
  });

  it("does not show a response time on an error bubble", () => {
    const html = render({ isError: true, thinkingMs: 4300, onRetry: vi.fn() });

    expect(html).not.toContain("Thought for 4.3s");
  });
});
