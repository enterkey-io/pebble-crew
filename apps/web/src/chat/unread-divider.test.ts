import { describe, expect, it } from 'vitest';
import { firstUnread, resolveDivider } from './unread-divider';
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

describe('resolveDivider', () => {
  const page = [m(41), m(42, 'user'), m(43)];
  it('waits while the first page starts inside the unread run, then fixes the real boundary', () => {
    const waiting = resolveDivider(undefined, 'a', 20, page, true);
    expect(waiting).toEqual({ key: 'a', fixed: false, id: undefined });
    const older = [m(19), m(20, 'user'), m(21), ...page];
    expect(resolveDivider(waiting, 'a', 20, older, true)).toEqual({
      key: 'a',
      fixed: true,
      id: '21',
    });
  });
  it('fixes on the first page when no earlier history is left', () => {
    expect(resolveDivider(undefined, 'a', 20, page, false).id).toBe('41');
  });
  it('stays put once fixed, even when newer replies arrive', () => {
    const fixed = resolveDivider(undefined, 'a', 41, page, true);
    expect(fixed).toEqual({ key: 'a', fixed: true, id: '43' });
    expect(resolveDivider(fixed, 'a', 43, [...page, m(44)], true)).toBe(fixed);
  });
  it('starts over for every conversation, including an empty one in between', () => {
    const a = resolveDivider(undefined, 'a', 41, page, true);
    const empty = resolveDivider(a, 'group', 0, [], false);
    expect(empty).toEqual({ key: 'group', fixed: false, id: undefined });
    expect(resolveDivider(empty, 'a', 43, page, true)).toEqual({
      key: 'a',
      fixed: true,
      id: undefined,
    });
  });
});
