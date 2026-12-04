// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ChatInput } from './chat-input';

function typeInto(textarea: HTMLTextAreaElement, value: string) {
  Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(textarea, value);
  textarea.dispatchEvent(new Event('input', { bubbles: true }));
}

describe('ChatInput word bounds (AI-141)', () => {
  let host: HTMLDivElement;
  let root: Root;
  let sent: string[];

  beforeEach(() => {
    Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
    sent = [];
    host = document.createElement('div');
    document.body.append(host);
    root = createRoot(host);
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    host.remove();
    vi.restoreAllMocks();
  });

  const render = async (quota: { min_words?: number; max_words?: number } | null = null) => {
    await act(async () =>
      root.render(
        <ChatInput
          onSend={(message) => sent.push(message)}
          chatLayout
          quota={{ limit: null, used: 0, remaining: null, resets_at: null, ...quota }}
        />
      )
    );
    return host.querySelector('textarea')!;
  };
  const sendButton = () => {
    const found = Array.from(host.querySelectorAll('button')).find((item) =>
      item.textContent?.includes('Send')
    );
    if (!found) throw new Error('Send button not found');
    return found as HTMLButtonElement;
  };
  const hint = () => host.querySelector('#chat-input-word-hint')?.textContent ?? null;

  it('disables send and shows how many words are missing below the minimum', async () => {
    const textarea = await render();
    await act(async () => typeInto(textarea, 'Why?'));

    expect(sendButton().disabled).toBe(true);
    expect(hint()).toContain('Add 2 more words');
    expect(hint()).toContain('1/3');
  });

  it('enables send at exactly the minimum', async () => {
    const textarea = await render();
    await act(async () => typeInto(textarea, 'What is this?'));

    expect(sendButton().disabled).toBe(false);
    expect(hint()).toBeNull();
  });

  it('blocks and reports how many words over the maximum', async () => {
    const textarea = await render();
    await act(async () => typeInto(textarea, ' '.repeat(0) + Array(201).fill('word').join(' ')));

    expect(sendButton().disabled).toBe(true);
    expect(hint()).toContain('Too long by 1 word');
    expect(host.querySelector('[role="alert"]')?.textContent).toContain('Too long');
  });

  it('sends a valid question and clears the box', async () => {
    const textarea = await render();
    await act(async () => typeInto(textarea, 'How does gradient descent work?'));
    await act(async () => sendButton().click());

    expect(sent).toEqual(['How does gradient descent work?']);
    expect(textarea.value).toBe('');
  });

  it('does not send a too-short question on Enter', async () => {
    const textarea = await render();
    await act(async () => typeInto(textarea, 'Why?'));
    await act(async () => {
      textarea.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })
      );
    });

    expect(sent).toEqual([]);
  });

  it('uses the bounds supplied by the backend', async () => {
    const textarea = await render({ min_words: 5, max_words: 10 });
    await act(async () => typeInto(textarea, 'four words only here'));

    expect(sendButton().disabled).toBe(true);
    expect(hint()).toContain('Add 1 more word');
  });

  it('counts Vietnamese words the same way', async () => {
    const textarea = await render();
    await act(async () => typeInto(textarea, 'Tại sao?'));

    expect(sendButton().disabled).toBe(true);
    expect(hint()).toContain('Add 1 more word');
  });
});
