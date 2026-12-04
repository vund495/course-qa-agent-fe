// @vitest-environment jsdom
import * as React from "react";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MarkdownEditor } from "./MarkdownEditor";

declare global {
  var IS_REACT_ACT_ENVIRONMENT: boolean | undefined;
}

let container: HTMLDivElement;
let root: Root | null = null;
let frames: FrameRequestCallback[] = [];

function Harness({ initial = "" }: { initial?: string }) {
  const [value, setValue] = React.useState(initial);
  return <MarkdownEditor id="description" value={value} onChange={setValue} />;
}

function button(name: string): HTMLButtonElement {
  const found = container.querySelector<HTMLButtonElement>(`[aria-label="${name}"]`);
  if (!found) throw new Error(`${name} button did not render`);
  return found;
}

async function mount(initial = "") {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => {
    root!.render(<Harness initial={initial} />);
  });
  return container.querySelector("textarea")!;
}

async function select(textarea: HTMLTextAreaElement, start: number, end: number) {
  await act(async () => {
    textarea.focus();
    textarea.setSelectionRange(start, end);
  });
}

async function press(name: string) {
  const target = button(name);
  await act(async () => {
    target.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
    target.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  });
  // The editor restores the selection in a frame; run it after React commits.
  await act(async () => {
    const queued = frames;
    frames = [];
    queued.forEach((callback) => callback(0));
  });
}

beforeEach(() => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  frames = [];
  vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => {
    frames.push(callback);
    return frames.length;
  });
});

afterEach(async () => {
  await act(async () => root?.unmount());
  root = null;
  container?.remove();
  vi.unstubAllGlobals();
});

describe("MarkdownEditor", () => {
  it("renders the formatting toolbar and the current value", () => {
    const html = renderToStaticMarkup(
      React.createElement(MarkdownEditor, {
        id: "info-note",
        value: "# Welcome",
        onChange: () => {},
      }),
    );

    expect(html).toContain('role="toolbar"');
    expect(html).toContain("Heading");
    expect(html).toContain("Bold");
    expect(html).toContain("Preview");
    expect(html).toContain('id="info-note"');
    expect(html).toContain("# Welcome");
  });

  it("stacks bold and italic and reports both as pressed", async () => {
    const textarea = await mount("hello");
    await select(textarea, 0, 5);

    await press("Bold");
    expect(textarea.value).toBe("**hello**");

    await press("Italic");
    expect(textarea.value).toBe("***hello***");
    expect(button("Bold").getAttribute("aria-pressed")).toBe("true");
    expect(button("Italic").getAttribute("aria-pressed")).toBe("true");
  });

  it("formats the word under the caret and toggles one mark off", async () => {
    const textarea = await mount("say hello now");
    await select(textarea, 5, 5);

    await press("Bold");
    await press("Italic");
    expect(textarea.value).toBe("say ***hello*** now");

    await press("Bold");
    expect(textarea.value).toBe("say *hello* now");
    expect(button("Bold").getAttribute("aria-pressed")).toBe("false");
    expect(button("Italic").getAttribute("aria-pressed")).toBe("true");
  });

  it("numbers the selected lines and toggles the list off", async () => {
    const textarea = await mount("first\nsecond");
    await select(textarea, 0, 12);

    await press("Numbered list");
    expect(textarea.value).toBe("1. first\n2. second");
    expect(button("Numbered list").getAttribute("aria-pressed")).toBe("true");

    await press("Numbered list");
    expect(textarea.value).toBe("first\nsecond");
    expect(button("Numbered list").getAttribute("aria-pressed")).toBe("false");
  });

  it("switches a bullet list to numbers instead of nesting prefixes", async () => {
    const textarea = await mount("first\nsecond");
    await select(textarea, 0, 12);

    await press("Bullet list");
    expect(textarea.value).toBe("- first\n- second");
    expect(button("Bullet list").getAttribute("aria-pressed")).toBe("true");

    await press("Numbered list");
    expect(textarea.value).toBe("1. first\n2. second");
    expect(button("Bullet list").getAttribute("aria-pressed")).toBe("false");
    expect(button("Numbered list").getAttribute("aria-pressed")).toBe("true");
  });
});
