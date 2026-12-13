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

export function useUnreadDivider(
  conversationKey: string,
  readCursor: number | undefined,
  messages: readonly ChatMessage[],
): string | undefined {
  const fixed = useRef<{ key: string; id: string | undefined } | undefined>(undefined);
  // Decide once per conversation, as soon as positioned history has loaded.
  if (fixed.current?.key !== conversationKey && messages.some((m) => m.position !== undefined))
    fixed.current = {
      key: conversationKey,
      id: readCursor === undefined ? undefined : firstUnread(messages, readCursor),
    };
  return fixed.current?.key === conversationKey ? fixed.current.id : undefined;
}
