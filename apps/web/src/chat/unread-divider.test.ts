import { expect, it } from 'vitest';
import { firstUnread } from './unread-divider';
import type { ChatMessage } from '../conversation';

const m = (id: number, role: ChatMessage['role'] = 'assistant'): ChatMessage => ({
  id: String(id),
  position: id,
  role,
  text: `Message ${id}`,
});

it('marks the first pebble message after the read position', () => {
  expect(firstUnread([m(1), m(2, 'user'), m(3), m(4)], 2)).toBe('3');
});
it('skips the owner’s own messages and tool rows', () => {
  expect(firstUnread([m(1), m(2, 'user'), m(3, 'tool'), m(4)], 1)).toBe('4');
});
it('returns nothing when everything has been read', () => {
  expect(firstUnread([m(1), m(2)], 2)).toBeUndefined();
});
it('ignores messages without a position, such as pending sends', () => {
  expect(firstUnread([{ id: 'pending-1', role: 'assistant', text: 'x' }], 0)).toBeUndefined();
});
