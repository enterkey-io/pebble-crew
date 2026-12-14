import { expect, test } from 'vitest';
import { activityDate, listTime } from './list-time';

const now = new Date(2026, 11, 14, 15, 0);

test('list times read like a phone chat list', () => {
  expect(listTime(new Date(2026, 11, 14, 9, 12), now, 'en-US')).toBe('9:12 AM');
  expect(listTime(new Date(2026, 11, 13, 23, 59), now, 'en-US')).toBe('Yesterday');
  expect(listTime(new Date(2026, 11, 10, 8, 0), now, 'en-US')).toBe('Thursday');
  expect(listTime(new Date(2026, 11, 4, 8, 0), now, 'en-US')).toBe('Dec 4');
  expect(listTime(new Date(2025, 11, 4, 8, 0), now, 'en-US')).toBe('Dec 4, 2025');
});

test('activity is read as epoch seconds, or milliseconds when that large', () => {
  expect(activityDate(1_700_000_000)?.getTime()).toBe(1_700_000_000_000);
  expect(activityDate(1_700_000_000_000)?.getTime()).toBe(1_700_000_000_000);
  expect(activityDate(0)).toBeUndefined();
  expect(activityDate(undefined)).toBeUndefined();
});
