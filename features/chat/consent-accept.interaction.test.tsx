// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { getSessionDetail } from '@/features/history/api';
import { streamWebConsent } from './api';
import { ChatWindow } from './chat-window';

vi.mock('sonner', () => ({
  toast: { error: vi.fn(), success: vi.fn(), info: vi.fn() },
}));

vi.mock('@/features/history/api', () => ({
  getSessionDetail: vi.fn(),
}));

vi.mock('./api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./api')>();
  return {
    ...actual,
    getChatQuota: vi.fn().mockResolvedValue(null),
    decideWebConsent: vi.fn(),
    streamWebConsent: vi.fn(),
  };
});

vi.mock('@/hooks/use-chat-stream', () => ({
  useChatStream: () => ({ sendMessage: vi.fn(), isStreaming: false }),
}));

vi.mock('./web-consent-prompt', () => ({
  WebConsentPrompt: ({
    onAccept,
    onDecline,
    notice,
  }: {
    onAccept: () => void;
    onDecline: () => void;
    notice?: string;
  }) => (
    <div data-testid="consent-prompt">
      {notice ? <p data-testid="consent-notice">{notice}</p> : null}
      <button type="button" onClick={() => void onAccept()}>
        Search the web
      </button>
      <button type="button" onClick={() => void onDecline()}>
        No, thanks
      </button>
    </div>
  ),
}));

const offer = {
  id: 'offer-1',
  session_id: 'session-1',
  scope_kind: 'full',
  question: 'Original question',
  query_scope: ['Original question'],
  conflict_note: null,
  conflict_citations: [],
  expires_at: '2026-12-01T00:00:00Z',
};

type StreamHandlers = Parameters<typeof streamWebConsent>[3];

describe('consent accept prompt visibility', () => {
  let host: HTMLDivElement;
  let root: Root;
  let handlers: StreamHandlers;
  let resolveStream: (value: Awaited<ReturnType<typeof streamWebConsent>>) => void;
  let rejectStream: (error: Error) => void;

  beforeEach(() => {
    Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
    globalThis.ResizeObserver = class {
      observe() {}
      unobserve() {}
      disconnect() {}
    } as never;
    Element.prototype.scrollIntoView = vi.fn();
    vi.mocked(getSessionDetail).mockResolvedValue({
      messages: [],
      pending_consent: offer,
    } as never);
    vi.mocked(streamWebConsent).mockImplementation((_id, _classId, _sessionId, next) => {
      handlers = next;
      return new Promise((resolve, reject) => {
        resolveStream = resolve;
        rejectStream = reject;
      });
    });
    host = document.createElement('div');
    document.body.append(host);
    root = createRoot(host);
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    host.remove();
    vi.clearAllMocks();
  });

  async function renderWindow() {
    await act(async () => {
      root.render(<ChatWindow classId="class-1" activeSessionId="session-1" />);
      await Promise.resolve();
    });
  }

  function promptVisible() {
    return Boolean(host.querySelector('[data-testid="consent-prompt"]'));
  }

  function accept() {
    const button = Array.from(host.querySelectorAll('button')).find(
      (item) => item.textContent === 'Search the web',
    );
    if (!button) throw new Error('Accept button is not rendered');
    return button;
  }

  it('hides the prompt immediately, shows Searching, and keeps it hidden on success', async () => {
    await renderWindow();
    expect(promptVisible()).toBe(true);

    await act(async () => {
      accept().click();
      await Promise.resolve();
    });

    expect(promptVisible()).toBe(false);
    expect(host.textContent).toContain('Searching');
    expect(vi.mocked(streamWebConsent)).toHaveBeenCalledTimes(1);

    await act(async () => {
      handlers.onDone({
        type: 'done',
        source: 'internet',
        usedWebSearch: true,
        threshold: 0,
        topScore: null,
        sessionId: 'session-1',
        userMessageId: null,
        assistantMessageId: 'web-1',
      });
      resolveStream({ kind: 'stream' });
      await Promise.resolve();
    });

    expect(promptVisible()).toBe(false);
  });

  it('shows the no-evidence notice once, inside the pending consent card', async () => {
    const noEvidence = 'I could not find enough evidence in this class\u0027s materials.';
    vi.mocked(getSessionDetail).mockResolvedValue({
      messages: [
        {
          id: 'user-1',
          role: 'USER',
          content: 'Original question',
          citations: [],
        },
        {
          id: 'assistant-1',
          role: 'ASSISTANT',
          content: noEvidence,
          citations: [],
        },
      ],
      pending_consent: { ...offer, assistant_message_id: 'assistant-1' },
    } as never);

    await renderWindow();

    expect(host.querySelectorAll('[data-testid="consent-prompt"]')).toHaveLength(1);
    const notices = host.querySelectorAll('[data-testid="consent-notice"]');
    expect(notices).toHaveLength(1);
    expect(notices[0].textContent).toBe(noEvidence);
    // The standalone notice bubble is replaced by the card, not duplicated.
    expect(host.textContent?.split(noEvidence)).toHaveLength(2);
    expect(host.textContent).toContain('Original question');
  });

  it("folds only the offer's own notice when the conversation advanced", async () => {
    const noEvidence = 'I could not find enough evidence in this class\u0027s materials.';
    let handlers:
      | {
          onToken: (text: string) => void;
          onDone: (event: {
            type: 'done';
            source: string;
            usedWebSearch: boolean;
            threshold: number;
            topScore: number | null;
            sessionId: string | null;
            userMessageId: string | null;
            assistantMessageId: string | null;
          }) => void;
        }
      | undefined;
    let resolveStream: (() => void) | undefined;

    vi.mocked(getSessionDetail).mockResolvedValue({
      messages: [
        { id: 'user-1', role: 'USER', content: 'Original question', citations: [] },
        { id: 'assistant-1', role: 'ASSISTANT', content: noEvidence, citations: [] },
        { id: 'user-2', role: 'USER', content: 'Later question', citations: [] },
        {
          id: 'assistant-2',
          role: 'ASSISTANT',
          content: 'Unrelated later answer.',
          citations: [],
        },
      ],
      pending_consent: {
        ...offer,
        assistant_message_id: 'assistant-1',
      },
    } as never);
    vi.mocked(streamWebConsent).mockImplementation((_id, _classId, _sessionId, next) => {
      handlers = next as never;
      return new Promise((resolve) => {
        resolveStream = () => resolve({ kind: 'stream' });
      });
    });

    await renderWindow();

    // The offer points at assistant-1, so the later answer must stay visible
    // and the notice must not be sourced from it.
    const notices = host.querySelectorAll('[data-testid="consent-notice"]');
    expect(notices).toHaveLength(1);
    expect(notices[0].textContent).toBe(noEvidence);
    expect(host.textContent).toContain('Later question');
    expect(host.textContent).toContain('Unrelated later answer.');
    expect(host.textContent?.split(noEvidence)).toHaveLength(2);
    expect(host.textContent?.split('Unrelated later answer.')).toHaveLength(2);

    const accept = Array.from(host.querySelectorAll('button')).find(
      (item) => item.textContent === 'Search the web',
    );
    expect(accept).toBeDefined();
    await act(async () => {
      accept!.click();
      await Promise.resolve();
    });

    await act(async () => {
      handlers!.onToken('Web answer text.');
      handlers!.onDone({
        type: 'done',
        source: 'internet',
        usedWebSearch: true,
        threshold: 0,
        topScore: null,
        sessionId: 'session-1',
        userMessageId: 'user-1',
        assistantMessageId: 'web-1',
      });
      resolveStream!();
      await Promise.resolve();
    });
    await act(async () => {
      await Promise.resolve();
    });

    expect(host.textContent).not.toContain(noEvidence);
    expect(host.textContent).toContain('Unrelated later answer.');
    expect(host.textContent).toContain('Web answer text.');
  });

  it('combines a legacy missing-scope offer with the no-evidence notice', async () => {
    const noEvidence = 'I could not find enough evidence in this class\u0027s materials.';
    vi.mocked(getSessionDetail).mockResolvedValue({
      messages: [
        { id: 'user-1', role: 'USER', content: 'Original question', citations: [] },
        { id: 'assistant-1', role: 'ASSISTANT', content: noEvidence, citations: [] },
      ],
      pending_consent: { ...offer, scope_kind: 'missing', query_scope: ['Y'] },
    } as never);

    await renderWindow();

    expect(host.querySelectorAll('[data-testid="consent-prompt"]')).toHaveLength(1);
    const notice = host.querySelector('[data-testid="consent-notice"]');
    expect(notice?.textContent).toBe(noEvidence);
    expect(host.textContent?.split(noEvidence)).toHaveLength(2);
    expect(host.textContent).toContain('Original question');

    const accept = Array.from(host.querySelectorAll('button')).find(
      (item) => item.textContent === 'Search the web',
    );
    expect(accept).toBeDefined();
  });

  it('keeps a grounded missing-scope offer hidden so its partial answer stays', async () => {
    vi.mocked(getSessionDetail).mockResolvedValue({
      messages: [
        { id: 'user-1', role: 'USER', content: 'Original question', citations: [] },
        {
          id: 'assistant-1',
          role: 'ASSISTANT',
          content: 'Grounded partial answer.',
          citations: [
            {
              index: 1,
              kind: 'curriculum',
              title: 'lesson.pdf',
              snippet: 'lesson',
              document_id: 'doc-1',
              page: 1,
            },
          ],
        },
      ],
      pending_consent: { ...offer, scope_kind: 'missing', query_scope: ['Y'] },
    } as never);

    await renderWindow();

    expect(promptVisible()).toBe(false);
    expect(host.textContent).toContain('Grounded partial answer.');
  });

  it('restores the same prompt when the request fails, without retrying on its own', async () => {
    await renderWindow();
    expect(promptVisible()).toBe(true);

    await act(async () => {
      accept().click();
      await Promise.resolve();
    });
    expect(promptVisible()).toBe(false);

    await act(async () => {
      rejectStream(new Error('Web search failed.'));
      await Promise.resolve();
    });

    expect(promptVisible()).toBe(true);
    expect(vi.mocked(streamWebConsent)).toHaveBeenCalledTimes(1);
  });

  it('does not restore a legacy missing-scope offer', async () => {
    vi.mocked(getSessionDetail).mockResolvedValue({
      messages: [],
      pending_consent: { ...offer, id: 'legacy-missing', scope_kind: 'missing' },
    } as never);

    await renderWindow();

    expect(promptVisible()).toBe(false);
  });

  it.each(['full', 'missing'] as const)(
    'hides the paired no-evidence card after a successful web answer (%s offer)',
    async (scopeKind) => {
      const noEvidence = 'I could not find enough evidence in this class\u0027s materials.';
      let handlers:
        | {
            onToken: (text: string) => void;
            onDone: (event: {
              type: 'done';
              source: string;
              usedWebSearch: boolean;
              threshold: number;
              topScore: number | null;
              sessionId: string | null;
              userMessageId: string | null;
              assistantMessageId: string | null;
            }) => void;
          }
        | undefined;
      let resolveStream: (() => void) | undefined;

      vi.mocked(getSessionDetail).mockResolvedValue({
        messages: [
          { id: 'user-1', role: 'USER', content: 'Original question', citations: [] },
          { id: 'assistant-1', role: 'ASSISTANT', content: noEvidence, citations: [] },
        ],
        pending_consent: {
          ...offer,
          scope_kind: scopeKind,
          query_scope: scopeKind === 'full' ? ['Original question'] : ['Y'],
          assistant_message_id: 'assistant-1',
        },
      } as never);
      vi.mocked(streamWebConsent).mockImplementation((_id, _classId, _sessionId, next) => {
        handlers = next as never;
        return new Promise((resolve) => {
          resolveStream = () => resolve({ kind: 'stream' });
        });
      });

      await renderWindow();
      expect(host.textContent?.split(noEvidence)).toHaveLength(2);

      const accept = Array.from(host.querySelectorAll('button')).find(
        (item) => item.textContent === 'Search the web',
      );
      expect(accept).toBeDefined();
      await act(async () => {
        accept!.click();
        await Promise.resolve();
      });

      await act(async () => {
        handlers!.onToken('Web answer text.');
        handlers!.onDone({
          type: 'done',
          source: 'internet',
          usedWebSearch: true,
          threshold: 0,
          topScore: null,
          sessionId: 'session-1',
          userMessageId: 'user-1',
          assistantMessageId: 'web-1',
        });
        resolveStream!();
        await Promise.resolve();
      });
      await act(async () => {
        await Promise.resolve();
      });

      expect(host.querySelectorAll('[data-testid="consent-prompt"]')).toHaveLength(0);
      expect(host.textContent).not.toContain(noEvidence);
      expect(host.textContent).toContain('Web answer text.');
      expect(host.textContent?.split('Web answer text.')).toHaveLength(2);
    },
  );

  it('restores the no-evidence answer when the user declines', async () => {
    const noEvidence = 'I could not find enough evidence in this class\u0027s materials.';
    vi.mocked(getSessionDetail).mockResolvedValue({
      messages: [
        { id: 'user-1', role: 'USER', content: 'Original question', citations: [] },
        { id: 'assistant-1', role: 'ASSISTANT', content: noEvidence, citations: [] },
      ],
      pending_consent: { ...offer, assistant_message_id: 'assistant-1' },
    } as never);

    await renderWindow();
    expect(host.textContent?.split(noEvidence)).toHaveLength(2);

    const decline = Array.from(host.querySelectorAll('button')).find(
      (item) => item.textContent === 'No, thanks',
    );
    expect(decline).toBeDefined();
    await act(async () => {
      decline!.click();
      await Promise.resolve();
    });

    expect(promptVisible()).toBe(false);
    expect(host.textContent).toContain(noEvidence);
  });

  it('keeps the accepted notice hidden when the conversation reloads', async () => {
    const noEvidence = 'I could not find enough evidence in this class\u0027s materials.';
    vi.mocked(getSessionDetail).mockResolvedValue({
      messages: [
        { id: 'user-1', role: 'USER', content: 'Original question', citations: [] },
        { id: 'assistant-1', role: 'ASSISTANT', content: noEvidence, citations: [] },
        {
          id: 'web-1',
          role: 'ASSISTANT',
          content: 'Persisted web answer.',
          citations: [
            {
              index: 1,
              kind: 'internet',
              title: 'Public reference',
              url: 'https://example.com/reference',
              snippet: 'A web snippet',
              document_id: null,
              page: null,
            },
          ],
          used_web_search: true,
        },
      ],
      pending_consent: null,
    } as never);

    await renderWindow();

    expect(host.textContent).not.toContain(noEvidence);
    expect(host.textContent).toContain('Persisted web answer.');
  });

  it('keeps an unrelated no-evidence answer visible after reload when questions differ', async () => {
    const unrelatedNotice = 'I could not find enough evidence for the first question.';
    vi.mocked(getSessionDetail).mockResolvedValue({
      messages: [
        { id: 'user-1', role: 'USER', content: 'First question', citations: [] },
        {
          id: 'assistant-1',
          role: 'ASSISTANT',
          content: unrelatedNotice,
          citations: [],
          original_question: 'First question',
        },
        {
          id: 'web-1',
          role: 'ASSISTANT',
          content: 'Web answer for the second question.',
          citations: [
            {
              index: 1,
              kind: 'internet',
              title: 'Public reference',
              url: 'https://example.com/reference',
              snippet: 'A web snippet',
              document_id: null,
              page: null,
            },
          ],
          used_web_search: true,
          original_question: 'Second question',
        },
      ],
      pending_consent: null,
    } as never);

    await renderWindow();

    expect(host.textContent).toContain(unrelatedNotice);
    expect(host.textContent).toContain('Web answer for the second question.');
  });

  it('does not hide a no-evidence answer that no web answer replaced', async () => {
    const noEvidence = 'I could not find enough evidence in this class\u0027s materials.';
    vi.mocked(getSessionDetail).mockResolvedValue({
      messages: [
        { id: 'user-1', role: 'USER', content: 'First question', citations: [] },
        { id: 'assistant-1', role: 'ASSISTANT', content: noEvidence, citations: [] },
        { id: 'user-2', role: 'USER', content: 'Follow-up question', citations: [] },
        {
          id: 'assistant-2',
          role: 'ASSISTANT',
          content: 'Grounded follow-up answer.',
          citations: [
            {
              index: 1,
              kind: 'curriculum',
              title: 'lesson.pdf',
              snippet: 'lesson',
              document_id: 'doc-1',
              page: 1,
            },
          ],
          used_web_search: false,
        },
      ],
      pending_consent: null,
    } as never);

    await renderWindow();

    expect(host.textContent).toContain(noEvidence);
    expect(host.textContent).toContain('Grounded follow-up answer.');
  });
});
