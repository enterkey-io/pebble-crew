import { expect, test } from 'vitest';
import { StartupTimeline } from './timing';

function clock(times: number[], server?: number) {
  const lines: string[] = [];
  const measures: [string, number][] = [];
  return {
    lines,
    measures,
    now: () => times.shift() ?? 0,
    mark() {},
    measure: (name: string, end: number) => measures.push([name, end]),
    serverTime: () => server,
    report: (line: string) => lines.push(line),
  };
}

test('reports each first-reached stage once, in startup order, when ready', () => {
  const c = clock([120, 300, 900, 1500], 640);
  const timeline = new StartupTimeline(c);
  timeline.mark('session');
  timeline.mark('status');
  timeline.mark('session'); // a reconnect does not move the first mark
  timeline.mark('roster');
  expect(c.lines).toEqual([]);
  timeline.mark('ready');
  timeline.mark('ticket'); // after ready nothing is recorded
  expect(c.lines).toEqual([
    'Pebble startup: status 300ms · session 120ms · roster 900ms · ready 1500ms · snapshot server 640ms',
  ]);
  expect(c.measures.map(([name]) => name)).toEqual([
    'pebble:status',
    'pebble:session',
    'pebble:roster',
    'pebble:ready',
  ]);
});
