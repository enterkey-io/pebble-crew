import { describe, expect, it } from 'vitest';
import { searchSections } from './sections';
import type { Hit } from './hits';
import type { RosterEntry } from '../search-roster';

const roster: RosterEntry[] = [
  { kind: 'pebble', key: 'rowan', name: 'Rowan', role: 'Operations' },
  { kind: 'pebble', key: 'arlo', name: 'Arlo', role: 'Team lead' },
  { kind: 'crew', key: '7', name: 'Launch planning', role: '' },
];
const hits: Hit[] = [
  { id: 'm1', kind: 'message', title: 'Arlo', snippet: 'weekly report' },
  { id: 'p1', kind: 'pebble', title: 'Rowan', snippet: '', profile: 'rowan' },
  { id: 'f1', kind: 'file', title: 'weekly-report.xlsx', snippet: 'Rowan' },
];

describe('search sections', () => {
  it('lists the roster when the query is empty', () => {
    expect(
      searchSections({ filter: 'all', query: '', matches: [], roster, hits: [] }).map(
        (s) => s.heading,
      ),
    ).toEqual(['Pebbles', 'Group chats']);
  });
  it('puts device matches first and groups server results by kind without repeats', () => {
    const sections = searchSections({
      filter: 'all',
      query: 'ro',
      matches: [roster[0]!],
      roster,
      hits,
    });
    expect(sections.map((s) => s.heading)).toEqual(['Pebbles', 'Messages', 'Files']);
  });
  it('narrows to one kind with a filter', () => {
    const sections = searchSections({
      filter: 'files',
      query: 'ro',
      matches: [roster[0]!],
      roster,
      hits,
    });
    expect(sections).toEqual([{ kind: 'content', heading: 'Files', hits: [hits[2]] }]);
  });
});
