import { describe, expect, it } from 'vitest';

import { applyWebConsentEvent, createWebConsentBubble, noEvidenceConsentMessage, upsertMessageForSession } from './consent-stream';
import type { ChatCitation } from '@/lib/sse';

const citation: ChatCitation = {
  index: 1,
  kind: 'internet',
  title: 'Public reference',
  url: 'https://example.com/reference',
  snippet: 'A web snippet',
  documentId: null,
  page: null,
  indexes: [],
  highlights: [],
};

describe('no-evidence consent card pairing', () => {
  it('pairs the last AI no-evidence answer with a full-question offer', () => {
    const messages = [
      { id: 'u1', role: 'user' as const },
      { id: 'a1', role: 'ai' as const },
    ];
    expect(noEvidenceConsentMessage(messages, { scopeKind: 'full' })).toBe(messages[1]);
  });

  it('pairs a no-evidence notice with a missing-scope offer too', () => {
    const messages = [
      { id: 'u1', role: 'user' as const },
      { id: 'a1', role: 'ai' as const, citations: [] },
    ];
    expect(noEvidenceConsentMessage(messages, { scopeKind: 'missing' })).toBe(messages[1]);
  });

  it('keeps a grounded partial answer visible for a missing-scope offer', () => {
    const messages = [
      { id: 'u1', role: 'user' as const },
      { id: 'a1', role: 'ai' as const, citations: [{ index: 1 }] },
    ];
    expect(noEvidenceConsentMessage(messages, { scopeKind: 'missing' })).toBeNull();
    expect(noEvidenceConsentMessage(messages, { scopeKind: 'full' })).toBeNull();
  });

  it('pairs the exact assistant message referenced by the offer', () => {
    const messages = [
      { id: 'u1', role: 'user' as const },
      { id: 'a1', role: 'ai' as const, backendMessageId: 'assistant-1' },
      { id: 'u2', role: 'user' as const },
      { id: 'a2', role: 'ai' as const, backendMessageId: 'assistant-2' },
    ];

    expect(
      noEvidenceConsentMessage(messages, {
        scopeKind: 'full',
        assistantMessageId: 'assistant-1',
      }),
    ).toBe(messages[1]);
    expect(
      noEvidenceConsentMessage(messages, {
        scopeKind: 'missing',
        assistantMessageId: 'assistant-2',
      }),
    ).toBe(messages[3]);
  });

  it('never folds a later answer when the referenced message is missing or grounded', () => {
    const messages = [
      { id: 'u1', role: 'user' as const },
      { id: 'a1', role: 'ai' as const, backendMessageId: 'assistant-1' },
      { id: 'u2', role: 'user' as const },
      { id: 'a2', role: 'ai' as const, backendMessageId: 'assistant-2' },
    ];

    expect(
      noEvidenceConsentMessage(messages, {
        scopeKind: 'full',
        assistantMessageId: 'assistant-unknown',
      }),
    ).toBeNull();

    const grounded = [
      messages[0],
      {
        id: 'a1',
        role: 'ai' as const,
        backendMessageId: 'assistant-1',
        citations: [{ index: 1 }],
      },
      messages[2],
      messages[3],
    ];
    expect(
      noEvidenceConsentMessage(grounded, {
        scopeKind: 'full',
        assistantMessageId: 'assistant-1',
      }),
    ).toBeNull();
  });

  it('legacy offers only pair the trailing answer and never cross a later turn', () => {
    const messages = [
      { id: 'a1', role: 'ai' as const },
      { id: 'u2', role: 'user' as const },
    ];
    expect(noEvidenceConsentMessage(messages, { scopeKind: 'full' })).toBeNull();
  });

  it('does not combine errors, a user-only transcript, or no offer', () => {
    const messages = [
      { id: 'u1', role: 'user' as const },
      { id: 'a1', role: 'ai' as const, isError: true },
    ];
    expect(noEvidenceConsentMessage(messages, { scopeKind: 'missing' })).toBeNull();
    expect(noEvidenceConsentMessage(messages, { scopeKind: 'full' })).toBeNull();
    expect(noEvidenceConsentMessage([{ id: 'u1', role: 'user' as const }], { scopeKind: 'full' })).toBeNull();
    expect(noEvidenceConsentMessage(messages, null)).toBeNull();
  });

  it('leaves the live web bubble out while an accepted offer is still pending', () => {
    const messages = [
      { id: 'u1', role: 'user' as const },
      { id: 'a1', role: 'ai' as const },
      { id: 'web-1', role: 'ai' as const },
    ];
    // The web bubble is skipped, so the notice stays folded into the card
    // instead of resurfacing as a second message while the stream runs.
    expect(
      noEvidenceConsentMessage(messages, { scopeKind: 'full' }, ['web-1']),
    ).toBe(messages[1]);
    expect(
      noEvidenceConsentMessage(messages, { scopeKind: 'missing' }, ['web-1']),
    ).toBe(messages[1]);
    expect(noEvidenceConsentMessage(messages, { scopeKind: 'full' })).toBe(messages[2]);
  });
});

describe('web consent stream bubble', () => {
  it('starts immediately in the Searching state', () => {
    const bubble = createWebConsentBubble('web-1');

    expect(bubble.content).toBe('');
    expect(bubble.trace).toEqual(['Searching the web', 'Writing the web answer']);
    expect(bubble.traceStep).toBe(0);
    expect(bubble.traceCompleted).toBe(false);
  });

  it('applies progress, tokens, citations, and done incrementally', () => {
    let bubble = createWebConsentBubble('web-1');
    bubble = applyWebConsentEvent(bubble, {
      type: 'progress',
      stage: 'searching',
      message: 'Searching the web',
    });
    bubble = applyWebConsentEvent(bubble, { type: 'token', text: 'A queue ' });
    bubble = applyWebConsentEvent(bubble, { type: 'token', text: 'is FIFO [1].' });
    bubble = applyWebConsentEvent(bubble, { type: 'citation', citation });
    bubble = applyWebConsentEvent(bubble, {
      type: 'done',
      source: 'internet',
      usedWebSearch: true,
      threshold: 0,
      topScore: null,
      sessionId: 'session-1',
      userMessageId: null,
      assistantMessageId: 'assistant-web-1',
    });

    expect(bubble.content).toBe('A queue is FIFO [1].');
    expect(bubble.citations).toEqual([citation]);
    expect(bubble.backendMessageId).toBe('assistant-web-1');
    expect(bubble.traceCompleted).toBe(true);
  });

  it('clears partial text on restart before retrying', () => {
    let bubble = createWebConsentBubble('web-1');
    bubble = applyWebConsentEvent(bubble, { type: 'token', text: 'partial' });
    bubble = applyWebConsentEvent(bubble, { type: 'restart' });

    expect(bubble.content).toBe('');
  });

  it('renders an error bubble without a persisted answer', () => {
    const bubble = applyWebConsentEvent(createWebConsentBubble('web-1'), {
      type: 'error',
      message: 'Web search failed.',
    });

    expect(bubble.content).toBe('Web search failed.');
    expect(bubble.isError).toBe(true);
    expect(bubble.traceCompleted).toBe(true);
  });

  it('keeps follow-up suggestions for the web answer', () => {
    let bubble = createWebConsentBubble('web-1');
    bubble = applyWebConsentEvent(bubble, {
      type: 'suggestions',
      questions: ['How does std::endl differ from "\\n"?'],
    });

    expect(bubble.suggestedQuestions).toEqual([
      'How does std::endl differ from "\\n"?',
    ]);
  });

  it('never appends a bubble into another conversation', () => {
    const existing = [{ id: 'doc-answer' }];
    const next = upsertMessageForSession(
      existing,
      { id: 'web-1' },
      { targetSessionId: 'session-a', currentSessionKey: 'session-b' },
    );

    expect(next).toBe(existing);
    expect(next).toEqual([{ id: 'doc-answer' }]);
  });

  it('upserts the same bubble while the owning conversation is selected', () => {
    const first = upsertMessageForSession(
      [{ id: 'doc-answer' }],
      { id: 'web-1', content: 'A' },
      { targetSessionId: 'session-a', currentSessionKey: 'session-a' },
    );
    const second = upsertMessageForSession(
      first,
      { id: 'web-1', content: 'A queue' },
      { targetSessionId: 'session-a', currentSessionKey: 'session-a' },
    );

    expect(second).toEqual([
      { id: 'doc-answer' },
      { id: 'web-1', content: 'A queue' },
    ]);
  });
});
