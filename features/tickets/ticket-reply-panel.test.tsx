// @vitest-environment jsdom
import * as React from "react";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("./api", () => ({
  TICKET_ATTACHMENT_LIMIT: 3,
  TICKET_IMAGE_MAX_BYTES: 5 * 1024 * 1024,
  TICKET_IMAGE_TYPES: ["image/png", "image/jpeg", "image/webp", "image/gif"],
  uploadTicketAttachments: vi.fn(),
  deleteTicketAttachment: vi.fn(),
}));

import { TicketReplyPanel } from "./ticket-reply-panel";
import type { PendingTicketAttachment } from "./ticket-attachment-composer";

declare global {
  var IS_REACT_ACT_ENVIRONMENT: boolean | undefined;
}

class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}

let container: HTMLDivElement;
let root: Root | null = null;

function Harness({ initial = "hello" }: { initial?: string }) {
  const [value, setValue] = React.useState(initial);
  const [attachments, setAttachments] = React.useState<PendingTicketAttachment[]>([]);
  return (
    <TicketReplyPanel
      ticketId="ticket-1"
      value={value}
      onChange={setValue}
      pendingAttachments={attachments}
      onAttachmentsChange={setAttachments}
      submitLabel="Send"
      onSubmit={() => undefined}
    />
  );
}

function button(name: string): HTMLButtonElement {
  const found = container.querySelector<HTMLButtonElement>(`[aria-label="${name}"]`);
  if (!found) throw new Error(`${name} button did not render`);
  return found;
}

async function press(name: string) {
  const target = button(name);
  await act(async () => {
    target.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
    target.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    await Promise.resolve();
  });
}

async function mount(initial?: string) {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => {
    root!.render(<Harness initial={initial} />);
  });
  return container.querySelector("textarea")!;
}

beforeEach(() => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  vi.stubGlobal("ResizeObserver", ResizeObserverStub);
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: () => undefined,
    removeListener: () => undefined,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
    dispatchEvent: () => false,
  }));
});

afterEach(async () => {
  await act(async () => root?.unmount());
  root = null;
  container.remove();
  vi.unstubAllGlobals();
});

describe("TicketReplyPanel formatting toolbar", () => {
  it("stacks bold and italic on the same selection", async () => {
    const textarea = await mount("hello");
    textarea.focus();
    textarea.setSelectionRange(0, 5);

    await press("Bold");
    await press("Italic");

    expect(textarea.value).toBe("***hello***");
    expect(button("Bold").getAttribute("aria-pressed")).toBe("true");
    expect(button("Italic").getAttribute("aria-pressed")).toBe("true");
  });

  it("formats the word under the caret and toggles one mark off", async () => {
    const textarea = await mount("say hello now");
    textarea.focus();
    textarea.setSelectionRange(5, 5);

    await press("Bold");
    await press("Italic");
    expect(textarea.value).toBe("say ***hello*** now");

    await press("Bold");
    expect(textarea.value).toBe("say *hello* now");
    expect(button("Bold").getAttribute("aria-pressed")).toBe("false");
    expect(button("Italic").getAttribute("aria-pressed")).toBe("true");
  });

  it("stacks a highlight on top of bold", async () => {
    const textarea = await mount("hello");
    textarea.focus();
    textarea.setSelectionRange(0, 5);

    await press("Bold");
    await press("Highlight");

    expect(textarea.value).toBe("**==hello==**");
    expect(button("Bold").getAttribute("aria-pressed")).toBe("true");
    expect(button("Highlight").getAttribute("aria-pressed")).toBe("true");
  });

  it("applies a bullet list to every selected line", async () => {
    const textarea = await mount("first\nsecond");
    textarea.focus();
    textarea.setSelectionRange(0, 12);

    await press("Bullet list");
    expect(textarea.value).toBe("- first\n- second");
  });

  it("keeps the attach and emoji controls on the same bar as the formatting rail", async () => {
    await mount("hello");
    const bold = button("Bold");
    const attach = button("Attach images");

    const bar = bold.parentElement;
    expect(bar).not.toBeNull();
    expect(bar!.contains(attach)).toBe(true);
    expect(bar!.contains(container.querySelector('[title="Insert emoji"]'))).toBe(true);
    expect(bar!.textContent).not.toContain("0/3");
  });
});
