// @vitest-environment jsdom
import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { CitationChip } from "./citation-chip";
import { AUTH_TOKEN_KEY } from "@/components/ui/nav-config";
import type { ChatCitation } from "@/lib/sse";

vi.mock("next/navigation", () => ({
  usePathname: () => "/student/class/c1/agent",
  useParams: () => ({ id: "c1" }),
}));

const citation: ChatCitation = {
  index: 1,
  kind: "curriculum",
  title: "Dsa.pdf",
  url: null,
  snippet: "Passage",
  documentId: "doc-1",
  page: 12,
  pages: [12],
  pageLabel: "12",
  section: "Dsa.pdf > 1.1 Introduction",
  indexes: [1],
  highlights: ["Passage"],
};

describe("curriculum citation chip", () => {
  let host: HTMLDivElement;
  let root: Root;
  let fetchMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
    localStorage.clear();
    localStorage.setItem(AUTH_TOKEN_KEY, "token-1");

    vi.spyOn(window, "open").mockReturnValue({
      opener: null,
      location: { href: "" },
      close: vi.fn(),
    } as unknown as Window);
    fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    host.remove();
    localStorage.clear();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("opens the class syllabus for a syllabus citation without fetching", async () => {
    const syllabusCitation: ChatCitation = {
      ...citation,
      title: "Class Syllabus.pdf",
      page: null,
      pages: [],
      pageLabel: null,
      section: "Chapter 1 > Introduction",
    };

    await act(async () => {
      root.render(<CitationChip citation={syllabusCitation} />);
    });

    const button = host.querySelector("button");
    await act(async () => {
      button?.click();
    });

    expect(window.open).toHaveBeenCalledWith(
      "/student/class/c1/syllabus",
      "_blank",
      "noopener,noreferrer",
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("renders a clean source-list label without markup or filename", async () => {
    await act(async () => {
      root.render(<CitationChip citation={citation} />);
    });

    const button = host.querySelector("button");
    expect(button?.textContent).toBe(
      "[1] Dsa · 1.1 Introduction · Trang 12",
    );
    expect(host.textContent).not.toContain(".pdf");
  });
});
