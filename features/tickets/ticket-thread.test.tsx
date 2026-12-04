// @vitest-environment jsdom
import * as React from "react";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { TicketThread, type TicketThreadEntry } from "./ticket-thread";

declare global {
  var IS_REACT_ACT_ENVIRONMENT: boolean | undefined;
}

function entries(count: number): TicketThreadEntry[] {
  return Array.from({ length: count }, (_, index) => ({
    id: `message-${index}`,
    authorName: "Student",
    createdAt: "2026-11-26T08:00:00Z",
    message: `message-${index}`,
    tone: "requester" as const,
  }));
}

let container: HTMLDivElement;
let root: Root | null = null;

beforeEach(() => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
});

afterEach(async () => {
  await act(async () => root?.unmount());
  root = null;
  container?.remove();
});

describe("TicketThread pagination", () => {
  it("shows only the newest page of a long thread", () => {
    const html = renderToStaticMarkup(<TicketThread entries={entries(20)} />);

    expect(html).toContain("Page 3 of 3");
    expect(html).toContain("message-19");
    expect(html).not.toContain("message-0");
    expect(html).not.toContain("message-11");
  });

  it("pages back to older messages", async () => {
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    await act(async () => {
      root!.render(<TicketThread entries={entries(20)} />);
    });

    const previous = container.querySelector<HTMLButtonElement>(
      '[aria-label="Previous page"]',
    );
    expect(previous).not.toBeNull();
    await act(async () => {
      previous!.dispatchEvent(new MouseEvent("click", { bubbles: true }));
      await Promise.resolve();
    });

    expect(container.textContent).toContain("Page 2 of 3");
    expect(container.textContent).toContain("message-15");
    expect(container.textContent).not.toContain("message-19");
  });

  it("renders a short thread without a pager", () => {
    const html = renderToStaticMarkup(<TicketThread entries={entries(3)} />);

    expect(html).toContain("message-0");
    expect(html).toContain("message-2");
    expect(html).not.toContain("Page 1 of 1");
  });
});
