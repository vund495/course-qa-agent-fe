import { mergeCitation } from '@/lib/citations';
import type { ChatCitation, ChatProgressStage, ChatStreamEvent } from '@/lib/sse';

export type WebConsentBubble = {
  id: string;
  content: string;
  citations: ChatCitation[];
  suggestedQuestions?: string[];
  trace: string[];
  traceStep: number;
  traceCompleted: boolean;
  isError?: boolean;
  backendMessageId?: string;
};

const WEB_PROGRESS_STEPS = ['Searching the web', 'Writing the web answer'];
const WEB_STAGE_INDEX: Record<ChatProgressStage, number> = {
  searching: 0,
  reading: 0,
  drafting: 1,
};

/** A separate bubble that appears immediately when the user accepts. */
export function createWebConsentBubble(id: string): WebConsentBubble {
  return {
    id,
    content: '',
    citations: [],
    trace: [...WEB_PROGRESS_STEPS],
    traceStep: 0,
    traceCompleted: false,
  };
}

/**
 * The no-evidence answer that belongs to a pending web consent offer.
 * ChatWindow renders that notice inside the consent card instead of as a
 * second message card.
 *
 * The offer's `assistantMessageId` identifies the exact answer to fold, so a
 * later unrelated answer can never be hidden in its place. Both offer scopes
 * are paired: `full` asks for the whole question after no evidence was found,
 * while `missing` asks only for the parts the materials do not cover. A
 * grounded partial answer must stay in the transcript, so only a notice without
 * citations is folded into the card. `excludedIds` keeps the live web bubble
 * (created when the user accepts, while the offer is still pending) out of the
 * pairing.
 *
 * Legacy offers without an id fall back to the trailing answer only; that
 * lookup stops at the first non-excluded message, so it cannot cross a later
 * user/assistant turn.
 */
export function noEvidenceConsentMessage<T extends {
  id: string;
  role: 'user' | 'ai';
  isError?: boolean;
  citations?: readonly unknown[];
  backendMessageId?: string;
}>(
  messages: T[],
  pending: {
    scopeKind: 'missing' | 'full';
    assistantMessageId?: string | null;
  } | null,
  excludedIds: ReadonlyArray<string | null | undefined> = [],
): T | null {
  if (!pending || messages.length === 0) return null;

  const isEligible = (candidate: T): boolean =>
    candidate.role === 'ai' &&
    !candidate.isError &&
    !(candidate.citations && candidate.citations.length > 0) &&
    !excludedIds.includes(candidate.id);

  const targetId = pending.assistantMessageId ?? null;
  if (targetId) {
    const target = messages.find(
      (message) =>
        message.backendMessageId === targetId || message.id === targetId,
    );
    return target && isEligible(target) ? target : null;
  }

  // Legacy fallback: only the trailing answer may pair, and the lookup stops at
  // the first non-excluded message so it cannot cross a later turn.
  for (let index = messages.length - 1; index >= 0; index -= 1) {
    const candidate = messages[index];
    if (excludedIds.includes(candidate.id)) continue;
    return isEligible(candidate) ? candidate : null;
  }
  return null;
}

/** Apply one consent SSE event to the in-flight web answer bubble. */
export function applyWebConsentEvent(
  bubble: WebConsentBubble,
  event: ChatStreamEvent,
): WebConsentBubble {
  if (event.type === 'progress') {
    const stepIndex = WEB_STAGE_INDEX[event.stage];
    const trace = [...bubble.trace];
    trace[stepIndex] = event.message ?? WEB_PROGRESS_STEPS[stepIndex];
    return { ...bubble, trace, traceStep: stepIndex };
  }
  if (event.type === 'token') {
    return { ...bubble, content: bubble.content + event.text };
  }
  if (event.type === 'restart') {
    return { ...bubble, content: '' };
  }
  if (event.type === 'citation') {
    return {
      ...bubble,
      citations: mergeCitation(bubble.citations, event.citation),
    };
  }
  if (event.type === 'suggestions') {
    return { ...bubble, suggestedQuestions: event.questions };
  }
  if (event.type === 'done') {
    return {
      ...bubble,
      traceCompleted: true,
      backendMessageId: event.assistantMessageId ?? undefined,
      ...(event.suggestedQuestions?.length
        ? { suggestedQuestions: event.suggestedQuestions }
        : {}),
    };
  }
  if (event.type === 'error') {
    return {
      ...bubble,
      content: event.message,
      isError: true,
      traceCompleted: true,
    };
  }
  return bubble;
}

/** Upsert by local id so repeated stream events never duplicate a bubble. */
export function upsertMessageById<T extends { id: string }>(
  messages: T[],
  message: T,
): T[] {
  const index = messages.findIndex((item) => item.id === message.id);
  if (index === -1) return [...messages, message];
  const next = messages.slice();
  next[index] = message;
  return next;
}

/**
 * Update the visible transcript only while the conversation that owns the
 * offer is still selected. A background stream may keep updating its saved
 * context without leaking the answer into another conversation.
 */
export function upsertMessageForSession<T extends { id: string }>(
  messages: T[],
  message: T,
  {
    targetSessionId,
    currentSessionKey,
  }: { targetSessionId: string; currentSessionKey: string },
): T[] {
  if (targetSessionId !== currentSessionKey) return messages;
  return upsertMessageById(messages, message);
}
