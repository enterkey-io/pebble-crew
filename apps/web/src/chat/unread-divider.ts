import { useRef } from 'react';
import type { ChatMessage } from '../conversation';

// The NEW divider (DESIGN.md, Timeline) marks the first message a pebble sent
// after the owner's saved read position. It is fixed when the chat opens and
// stays until the owner leaves, so replies that arrive while reading don't move it.

export function firstUnread(messages: readonly ChatMessage[], readCursor: number) {
  return messages.find(
    (m) => m.role === 'assistant' && m.id && m.position !== undefined && m.position > readCursor,
  )?.id;
}

/** Where the divider stands for one conversation: still waiting for history, or fixed. */
export type DividerState = {
  key: string;
  fixed: boolean;
  id: string | undefined;
  /** The read position when the chat opened; opening it moves the live cursor forward. */
  cursor?: number | undefined;
};

/**
 * Fixes the divider once the loaded history is known to contain the boundary:
 * a positioned message at or before the read position, or no earlier page left.
 * Until then it waits, so a first page that starts inside the unread run never
 * marks its own first message as NEW. A new conversation always starts over.
 */
export function resolveDivider(
  state: DividerState | undefined,
  conversationKey: string,
  readCursor: number | undefined,
  messages: readonly ChatMessage[],
  hasEarlier: boolean,
): DividerState {
  if (state?.key === conversationKey && state.fixed) return state;
  const positioned = messages.some((m) => m.position !== undefined);
  if (!positioned) return { key: conversationKey, fixed: false, id: undefined };
  // Keep the cursor from the first loaded page while waiting for older pages.
  const cursor =
    state?.key === conversationKey && state.cursor !== undefined ? state.cursor : readCursor;
  if (cursor === undefined) return { key: conversationKey, fixed: true, id: undefined };
  const boundaryLoaded =
    !hasEarlier || messages.some((m) => m.position !== undefined && m.position <= cursor);
  if (!boundaryLoaded) return { key: conversationKey, fixed: false, id: undefined, cursor };
  return { key: conversationKey, fixed: true, id: firstUnread(messages, cursor), cursor };
}

export function useUnreadDivider(
  conversationKey: string,
  readCursor: number | undefined,
  messages: readonly ChatMessage[],
  hasEarlier: boolean,
): string | undefined {
  const state = useRef<DividerState | undefined>(undefined);
  state.current = resolveDivider(state.current, conversationKey, readCursor, messages, hasEarlier);
  return state.current.id;
}
