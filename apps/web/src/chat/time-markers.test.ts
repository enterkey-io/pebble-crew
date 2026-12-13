import { expect, it } from 'vitest';
import { timeLabel, timeMarkers } from './time-markers';

const now = new Date(2026, 11, 13, 15, 0);
const at = (day: number, hour: number, minute = 0) => new Date(2026, 11, day, hour, minute);

it('labels the first message of each day and messages after an hour of quiet', () => {
  const labels = timeMarkers(
    [at(12, 9), at(12, 9, 5), at(13, 9, 12), at(13, 9, 40), at(13, 10, 40), at(13, 11, 39)],
    now,
    'en-US',
  );
  expect(labels).toEqual([
    'Yesterday 9:00 AM',
    undefined,
    'Today 9:12 AM',
    undefined,
    'Today 10:40 AM',
    undefined,
  ]);
});
it('skips undated items without resetting the gap', () => {
  expect(timeMarkers([at(13, 9), undefined, at(13, 9, 30)], now, 'en-US')).toEqual([
    'Today 9:00 AM',
    undefined,
    undefined,
  ]);
});
it('names older days with the weekday, and adds the year only when it differs', () => {
  expect(timeLabel(at(8, 10, 15), now, 'en-US')).toBe('Tue, Dec 8 10:15 AM');
  expect(timeLabel(new Date(2025, 11, 8, 10, 15), now, 'en-US')).toBe('Mon, Dec 8, 2025 10:15 AM');
});
