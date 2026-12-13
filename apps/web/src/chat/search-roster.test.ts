import { expect, it } from 'vitest';
import { matchRoster, searchRoster, type RosterEntry } from './search-roster';

const roster: RosterEntry[] = [
  { kind: 'pebble', key: 'sage', name: 'Sage', role: 'Researcher' },
  { kind: 'pebble', key: 'rowan', name: 'Rowan', role: 'Operations' },
  { kind: 'pebble', key: 'cleo', name: 'Cleo', role: 'Routines' },
  { kind: 'pebble', key: 'zoe', name: 'Zoë', role: 'Assistant' },
  { kind: 'crew', key: 'room-1', name: 'Launch planning', role: '' },
  { kind: 'pebble', key: 'baro', name: 'Baron', role: 'Writer' },
];
const keys = (query: string) => matchRoster(roster, query).map((entry) => entry.key);

it('puts name prefixes before role words and substrings', () => {
  expect(keys('ro')).toEqual(['rowan', 'cleo', 'baro']);
});
it('matches any word of a crew name, ignoring case and accents', () => {
  expect(keys('PLAN')).toEqual(['room-1']);
  expect(keys('zoe')).toEqual(['zoe']);
});
it('finds a pebble by its role', () => {
  expect(keys('research')).toEqual(['sage']);
});
it('returns nothing for an empty query or no match, so content search takes over', () => {
  expect(keys('  ')).toEqual([]);
  expect(keys('launch plan v2')).toEqual([]);
});
it('caps the list', () => {
  expect(matchRoster(roster, 'a', 2)).toHaveLength(2);
});
it('builds the roster from visible pebbles with their roles, then crews', () => {
  expect(
    searchRoster(
      [
        { profile: 'sage', name: 'Sage' },
        { profile: 'old', name: 'Old', hidden: true },
      ],
      [{ profile: 'sage', role: { title: 'Researcher' } }],
      [{ room_id: 'r1', name: 'Launch' }, { room_id: 'r2' }],
    ),
  ).toEqual([
    { kind: 'pebble', key: 'sage', name: 'Sage', role: 'Researcher' },
    { kind: 'crew', key: 'r1', name: 'Launch', role: '' },
    { kind: 'crew', key: 'r2', name: 'Group chat', role: '' },
  ]);
});
