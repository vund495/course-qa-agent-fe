// @vitest-environment jsdom
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  usePathname: () => "/student/class/class-1/agent",
  useParams: () => ({ id: "class-1" }),
}));

import { WebConsentPrompt } from "./web-consent-prompt";

const baseOffer = {
  id: "offer-1",
  sessionId: "session-1",
  scopeKind: "full" as const,
  question: "What is X and Y?",
  queryScope: ["What is X and Y?"],
  conflictNote: null,
  conflictCitations: [],
  expiresAt: "2026-11-16T10:00:00Z",
  assistantMessageId: "assistant-1",
};

function render(scopeKind: "missing" | "full") {
  return renderToStaticMarkup(
    React.createElement(WebConsentPrompt, {
      offer: {
        id: "offer-1",
        sessionId: "session-1",
        scopeKind,
        question: "What is X and Y?",
        queryScope: scopeKind === "full" ? ["What is X and Y?"] : ["Y"],
        conflictNote: null,
        conflictCitations: [],
        expiresAt: "2026-11-16T10:00:00Z",
        assistantMessageId: "assistant-1",
      },
      onAccept: vi.fn(),
      onDecline: vi.fn(),
    }),
  );
}

describe("WebConsentPrompt", () => {
  it("shows the exact missing scope and explicit accept/decline actions", () => {
    const html = render("missing");
    expect(html).toContain("Some parts need the web");
    expect(html).toContain("<li>Y</li>");
    expect(html).toContain("Search the web");
    expect(html).toContain("No, thanks");
    expect(html).toContain('aria-label="Web search consent"');
  });

  it("shows the full question for a none outcome", () => {
    const html = render("full");
    expect(html).toContain("Course materials are not enough");
    expect(html).toContain("What is X and Y?");
  });

  it("shows Searching and disables both actions while the web stream starts", () => {
    const html = renderToStaticMarkup(
      React.createElement(WebConsentPrompt, {
        offer: {
          id: "offer-1",
          sessionId: "session-1",
          scopeKind: "full",
          question: "What is X and Y?",
          queryScope: ["What is X and Y?"],
          conflictNote: null,
          conflictCitations: [],
          expiresAt: "2026-11-16T10:00:00Z",
          assistantMessageId: "assistant-1",
        },
        busy: true,
        onAccept: vi.fn(),
        onDecline: vi.fn(),
      }),
    );
    expect(html).toContain("Searching the web...");
    expect(html).toContain('aria-busy="true"');
    expect(html.match(/disabled=""/g)?.length).toBe(2);
  });

  it("shows a conflict warning and both conflicting source chips", () => {
    const html = renderToStaticMarkup(
      React.createElement(WebConsentPrompt, {
        offer: {
          id: "offer-1",
          sessionId: "session-1",
          scopeKind: "missing",
          question: "What is X and Y?",
          queryScope: ["Y"],
          conflictNote: "**Source conflict warning:** Source one says early; source two says late.",
          conflictCitations: [
            {
              index: 1,
              kind: "curriculum",
              title: "source-one.pdf",
              url: null,
              snippet: "early",
              documentId: "doc-1",
              page: 1,
              indexes: [1],
              highlights: [],
            },
            {
              index: 2,
              kind: "curriculum",
              title: "source-two.pdf",
              url: null,
              snippet: "late",
              documentId: "doc-2",
              page: 2,
              indexes: [2],
              highlights: [],
            },
          ],
          expiresAt: "2026-11-16T10:00:00Z",
          assistantMessageId: "assistant-1",
        },
        onAccept: vi.fn(),
        onDecline: vi.fn(),
      }),
    );
    expect(html).toContain("Source conflict warning");
    expect(html).toContain("No winner is selected");
    expect(html).toContain("source-one");
    expect(html).toContain("source-two");
    expect(html).toContain("Trang 1");
    expect(html).toContain("Trang 2");
    expect(html).not.toContain(".pdf");
  });

  it("renders the no-materials notice and web actions in one consent card", () => {
    const html = renderToStaticMarkup(
      React.createElement(WebConsentPrompt, {
        offer: {
          id: "offer-1",
          sessionId: "session-1",
          scopeKind: "full",
          question: "What is X and Y?",
          queryScope: ["What is X and Y?"],
          conflictNote: null,
          conflictCitations: [],
          expiresAt: "2026-11-16T10:00:00Z",
          assistantMessageId: "assistant-1",
        },
        notice: "I could not find enough supporting information in this class's materials.",
        onAccept: vi.fn(),
        onDecline: vi.fn(),
      }),
    );

    expect(html.match(/<section/g)).toHaveLength(1);
    expect(html).toContain("I could not find enough supporting information");
    expect(html).toContain("Course materials are not enough");
    expect(html).toContain("Search the web");
    expect(html).toContain("No, thanks");
    expect(html).toContain("What is X and Y?");
  });

  it("uses the question language for the consent card", () => {
    const html = renderToStaticMarkup(
      React.createElement(WebConsentPrompt, {
        offer: {
          id: "offer-1",
          sessionId: "session-1",
          scopeKind: "full",
          question: "Tôi nên bắt đầu học C++ từ đâu?",
          queryScope: ["Tôi nên bắt đầu học C++ từ đâu?"],
          conflictNote: null,
          conflictCitations: [],
          expiresAt: "2026-11-16T10:00:00Z",
          assistantMessageId: "assistant-1",
        },
        notice: "Tôi không tìm thấy đủ thông tin trong tài liệu của lớp.",
        onAccept: vi.fn(),
        onDecline: vi.fn(),
      }),
    );

    expect(html).toContain("Tài liệu khóa học chưa đủ");
    expect(html).toContain("Tìm trên web");
    expect(html).toContain("Không, cảm ơn");
    expect(html).toContain("Tôi không tìm thấy đủ thông tin");
    expect(html).not.toContain("Course materials are not enough");
    expect(html).not.toContain("Search the web");
  });

  it("combines the notice with a missing-scope offer in one card", () => {
    const html = renderToStaticMarkup(
      React.createElement(WebConsentPrompt, {
        offer: { ...baseOffer, scopeKind: "missing", queryScope: ["Y"] },
        notice: "I could not find enough supporting information in this class's materials.",
        onAccept: vi.fn(),
        onDecline: vi.fn(),
      }),
    );

    expect(html.match(/<section/g)).toHaveLength(1);
    expect(html).toContain("Some parts need the web");
    expect(html).toContain("<li>Y</li>");
    // The notice appears once, inside the card, never as a duplicated block.
    expect(
      html.split("I could not find enough supporting information"),
    ).toHaveLength(2);
    expect(html).toContain("Search the web");
    expect(html).toContain("No, thanks");
  });

  it("keeps both actions usable on a combined missing-scope card", async () => {
    Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
    const host = document.createElement("div");
    document.body.append(host);
    const onAccept = vi.fn();
    const onDecline = vi.fn();
    const root = createRoot(host);

    await act(async () => {
      root.render(
        React.createElement(WebConsentPrompt, {
          offer: { ...baseOffer, scopeKind: "missing", queryScope: ["Y"] },
          notice: "I could not find enough supporting information.",
          onAccept,
          onDecline,
        }),
      );
    });

    expect(host.querySelectorAll('[role="region"]')).toHaveLength(1);
    const buttons = Array.from(host.querySelectorAll("button"));
    const accept = buttons.find((button) => button.textContent === "Search the web");
    const decline = buttons.find((button) => button.textContent === "No, thanks");
    expect(accept).toBeDefined();
    expect(decline).toBeDefined();

    await act(async () => {
      accept!.click();
    });
    await act(async () => {
      decline!.click();
    });

    expect(onAccept).toHaveBeenCalledTimes(1);
    expect(onDecline).toHaveBeenCalledTimes(1);

    await act(async () => root.unmount());
    host.remove();
  });

  it("detects Vietnamese accents outside the old partial diacritic set", () => {
    const html = renderToStaticMarkup(
      React.createElement(WebConsentPrompt, {
        offer: {
          ...baseOffer,
          question: "Bạn có thể giải thích sự khác nhau giữa hai cách này?",
          queryScope: ["Bạn có thể giải thích sự khác nhau giữa hai cách này?"],
        },
        notice: "Tôi không tìm thấy đủ thông tin trong tài liệu của lớp.",
        onAccept: vi.fn(),
        onDecline: vi.fn(),
      }),
    );

    expect(html).toContain("Tài liệu khóa học chưa đủ");
    expect(html).toContain("Tìm trên web");
    expect(html).toContain("Không, cảm ơn");
    expect(html).not.toContain("Course materials are not enough");
    expect(html).not.toContain("No, thanks");
  });

  it("detects diacritic-free Vietnamese and keeps English English", () => {
    const viHtml = renderToStaticMarkup(
      React.createElement(WebConsentPrompt, {
        offer: {
          ...baseOffer,
          question: "giai thich de quy la gi",
          queryScope: ["giai thich de quy la gi"],
        },
        onAccept: vi.fn(),
        onDecline: vi.fn(),
      }),
    );
    expect(viHtml).toContain("Tài liệu khóa học chưa đủ");

    const enHtml = renderToStaticMarkup(
      React.createElement(WebConsentPrompt, {
        offer: {
          ...baseOffer,
          question: "Can you explain recursion and give an example?",
          queryScope: ["Can you explain recursion and give an example?"],
        },
        onAccept: vi.fn(),
        onDecline: vi.fn(),
      }),
    );
    expect(enHtml).toContain("Course materials are not enough");
    expect(enHtml).toContain("Search the web");
    expect(enHtml).not.toContain("Tài liệu khóa học chưa đủ");
  });
});
