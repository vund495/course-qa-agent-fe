'use client';

import * as React from 'react';

import { MarkdownContent } from '@/components/shared/MarkdownContent';
import { formatInlineCitations } from '@/lib/citations';
import type { ChatCitation } from '@/lib/sse';

function cleanMathDelimiters(text: string): string {
  // Convert any unparsed LaTeX $...$ or $$...$$ to clean inline code so raw dollar signs never leak
  return text
    .split(/(```[\s\S]*?```|`[^`\n]*`)/g)
    .map((segment, index) => {
      if (index % 2 === 1) return segment;
      return segment
        .replace(/\$\$([\s\S]*?)\$\$/g, '`$1`')
        .replace(/\$([^\$\n]+)\$/g, '`$1`');
    })
    .join('');
}

/**
 * Chat answers are LLM output, so they get the full Markdown surface: GFM
 * tables, blockquotes, lists, inline code and fenced code blocks with a copy
 * button - instead of the old hand-rolled subset that leaked raw backticks.
 *
 * Curriculum citation markers are stripped from the body: the citation chips
 * rendered under the answer already carry the source. Web markers keep their
 * existing italic labels.
 */
export function ChatMarkdown({
  content,
  citations = [],
}: {
  content: string;
  citations?: ChatCitation[];
}) {
  const formatted = React.useMemo(() => {
    const cited = formatInlineCitations(content, citations);
    return cleanMathDelimiters(cited);
  }, [content, citations]);

  return <MarkdownContent content={formatted} className="chat-markdown" />;
}
