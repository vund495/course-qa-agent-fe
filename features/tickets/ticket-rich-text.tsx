"use client";

import * as React from "react";
import {
  Bold,
  Code,
  Highlighter,
  Italic,
  Link2,
  List,
  ListOrdered,
  Minus,
  Quote,
  Strikethrough,
  Underline,
} from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Ticket replies were plain text. The reply panel now offers the formatting
 * shortcuts users expect from a helpdesk composer, so the same tiny markdown-ish
 * subset is rendered back: **bold**, *italic*, __underline__, ~~strike~~,
 * ==highlight==, `code`, "> " quotes, "- " bullets, "1. " steps, a "---"
 * separator and safe http(s)/mailto links ("[label](url)"). Marks can nest, so
 * combined formats such as ***bold italic*** or **==bold highlight==** render
 * together. No HTML is produced, so message content can never inject markup.
 */

type InlineMark = "**" | "__" | "~~" | "==" | "*";

type InlineFrame = {
  mark: InlineMark;
  start: number;
  children: React.ReactNode[];
};

const LINK_PATTERN = /^\[([^[\]\n]+)\]\(((?:https?:\/\/|mailto:)[^\s)]+)\)/;

function wrapMark(frame: InlineFrame, keyPrefix: string): React.ReactNode {
  const key = `${keyPrefix}-${frame.start}-${frame.mark}`;
  switch (frame.mark) {
    case "**":
      return <strong key={key}>{frame.children}</strong>;
    case "__":
      return <u key={key}>{frame.children}</u>;
    case "~~":
      return <s key={key}>{frame.children}</s>;
    case "==":
      return (
        <mark key={key} className="rounded-[3px] bg-[#FFF1A8] px-0.5 text-inherit">
          {frame.children}
        </mark>
      );
    default:
      return <em key={key}>{frame.children}</em>;
  }
}

/**
 * Parses the tiny inline markdown subset with a stack, so marks can nest
 * (`***bold italic***`, `**==bold highlight==**`, ...) instead of only one
 * format rendering at a time. Unclosed markers fall back to literal text.
 */
function renderInline(text: string, keyPrefix: string): React.ReactNode[] {
  const root: React.ReactNode[] = [];
  const stack: InlineFrame[] = [];
  let buffer = "";
  let cursor = 0;

  const target = () => (stack.length > 0 ? stack[stack.length - 1].children : root);
  const flush = () => {
    if (!buffer) return;
    target().push(buffer);
    buffer = "";
  };
  const close = (width: number) => {
    flush();
    const frame = stack.pop();
    if (!frame) return;
    target().push(wrapMark(frame, keyPrefix));
    cursor += width;
  };

  while (cursor < text.length) {
    const char = text[cursor];

    if (char === "`") {
      const end = text.indexOf("`", cursor + 1);
      if (end !== -1) {
        flush();
        target().push(
          <code
            key={`${keyPrefix}-code-${cursor}`}
            className="rounded bg-[#F2F2F2] px-1 py-0.5 font-mono text-[0.92em]"
          >
            {text.slice(cursor + 1, end)}
          </code>,
        );
        cursor = end + 1;
        continue;
      }
    }

    if (char === "[") {
      const match = LINK_PATTERN.exec(text.slice(cursor));
      if (match) {
        flush();
        target().push(
          <a
            key={`${keyPrefix}-link-${cursor}`}
            href={match[2]}
            target="_blank"
            rel="noopener noreferrer"
            className="break-words text-[#2A5D8F] underline underline-offset-2"
          >
            {match[1]}
          </a>,
        );
        cursor += match[0].length;
        continue;
      }
    }

    if (char === "*") {
      const top = stack[stack.length - 1];
      const next = text[cursor + 1];
      if (top?.mark === "*") {
        close(1);
        continue;
      }
      if (top?.mark === "**" && next === "*") {
        close(2);
        continue;
      }
      flush();
      if (next === "*") {
        stack.push({ mark: "**", start: cursor, children: [] });
        cursor += 2;
      } else {
        stack.push({ mark: "*", start: cursor, children: [] });
        cursor += 1;
      }
      continue;
    }

    const pair = text.slice(cursor, cursor + 2);
    if (pair === "__" || pair === "~~" || pair === "==") {
      const top = stack[stack.length - 1];
      if (top?.mark === pair) {
        close(2);
        continue;
      }
      flush();
      stack.push({ mark: pair, start: cursor, children: [] });
      cursor += 2;
      continue;
    }

    buffer += char;
    cursor += 1;
  }

  flush();
  while (stack.length > 0) {
    const frame = stack.pop()!;
    target().push(frame.mark, ...frame.children);
  }
  return root;
}

export function TicketMessageText({
  text,
  className,
}: {
  text: string;
  className?: string;
}) {
  const blocks = React.useMemo(() => {
    const lines = text.split(/\r?\n/);
    const out: React.ReactNode[] = [];
    let list: { ordered: boolean; items: string[] } | null = null;

    const flushList = () => {
      if (!list) return;
      const Tag = list.ordered ? "ol" : "ul";
      out.push(
        <Tag
          key={`list-${out.length}`}
          className={cn(
            "my-1.5 space-y-1 pl-5",
            list.ordered ? "list-decimal" : "list-disc",
          )}
        >
          {list.items.map((item, index) => (
            <li key={index}>{renderInline(item, `li-${out.length}-${index}`)}</li>
          ))}
        </Tag>,
      );
      list = null;
    };

    lines.forEach((line, index) => {
      const ordered = /^\d+\.\s+/.test(line);
      const bullet = /^[-*]\s+/.test(line);
      if (ordered || bullet) {
        const body = line.replace(/^\d+\.\s+/, "").replace(/^[-*]\s+/, "");
        if (!list || list.ordered !== ordered) {
          flushList();
          list = { ordered, items: [body] };
        } else {
          list.items.push(body);
        }
        return;
      }
      flushList();
      if (line.trim() === "---") {
        out.push(<hr key={`hr-${index}`} className="my-3 border-[#E5E5E5]" />);
        return;
      }
      if (line.startsWith("> ")) {
        out.push(
          <blockquote
            key={`quote-${index}`}
            className="my-1.5 border-l-2 border-[#C9C9C9] pl-3 text-[#5A5A5A]"
          >
            {renderInline(line.slice(2), `quote-${index}`)}
          </blockquote>,
        );
        return;
      }
      if (line.trim() === "") {
        out.push(<div key={`gap-${index}`} className="h-2" />);
        return;
      }
      out.push(
        <p key={`p-${index}`} className="whitespace-pre-wrap break-words">
          {renderInline(line, `p-${index}`)}
        </p>,
      );
    });
    flushList();
    return out;
  }, [text]);

  return <div className={cn("space-y-0.5 text-sm leading-relaxed", className)}>{blocks}</div>;
}

type TicketToolbarAction = {
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
};

const TICKET_TOOLBAR: TicketToolbarAction[] = [
  { id: "code", label: "Code", icon: Code },
  { id: "quote", label: "Quote", icon: Quote },
  { id: "bold", label: "Bold", icon: Bold },
  { id: "italic", label: "Italic", icon: Italic },
  { id: "underline", label: "Underline", icon: Underline },
  { id: "highlight", label: "Highlight", icon: Highlighter },
  { id: "strike", label: "Strikethrough", icon: Strikethrough },
  { id: "ordered", label: "Numbered list", icon: ListOrdered },
  { id: "bullets", label: "Bullet list", icon: List },
  { id: "link", label: "Link", icon: Link2 },
  { id: "divider", label: "Divider", icon: Minus },
];

/**
 * Formatting rail for the reply box. Each action toggles its mark over the
 * selection (or the word under the caret), so several formats can be stacked
 * at once; `activeIds` mirrors the marks that apply where the caret sits.
 * `trailing` hosts the attachment/emoji controls so the composer keeps a
 * single top bar.
 */
export function TicketReplyToolbar({
  activeIds = [],
  disabled = false,
  onAction,
  trailing,
}: {
  activeIds?: string[];
  disabled?: boolean;
  onAction: (id: string) => void;
  trailing?: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center gap-0.5 border-b border-[#E5E5E5] bg-[#FAFAFA] px-1.5 py-1">
      {TICKET_TOOLBAR.map((action) => {
        const Icon = action.icon;
        const active = activeIds.includes(action.id);
        return (
          <button
            key={action.id}
            type="button"
            title={action.label}
            aria-label={action.label}
            aria-pressed={active}
            disabled={disabled}
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => onAction(action.id)}
            className={cn(
              "flex size-7 items-center justify-center rounded transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 disabled:cursor-not-allowed disabled:opacity-40",
              active
                ? "bg-[#E4E4E4] text-[#111111]"
                : "text-[#5A5A5A] hover:bg-[#EDEDED] hover:text-[#111111]",
            )}
          >
            <Icon className="size-3.5" />
          </button>
        );
      })}
      {trailing ? (
        <div className="flex items-center gap-1.5 pl-1">{trailing}</div>
      ) : null}
    </div>
  );
}
