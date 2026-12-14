import type { RosterEntry } from '../search-roster';
import type { Hit, HitKind } from './hits';

export type SearchFilter = 'all' | 'pebbles' | 'messages' | 'crews' | 'files' | 'routines';
export const searchFilters: { value: SearchFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'pebbles', label: 'Pebbles' },
  { value: 'messages', label: 'Messages' },
  { value: 'crews', label: 'Crews' },
  { value: 'files', label: 'Files' },
  { value: 'routines', label: 'Routines' },
];
const filterKind: Record<Exclude<SearchFilter, 'all'>, HitKind> = {
  pebbles: 'pebble',
  messages: 'message',
  crews: 'crew',
  files: 'file',
  routines: 'routine',
};
/** The word shown beside a result on the phone sheet. */
export const kindLabel: Record<HitKind, string> = {
  pebble: 'Pebble',
  message: 'Message',
  crew: 'Crew',
  file: 'File',
  routine: 'Routine',
};
const headings: Record<HitKind, string> = {
  pebble: 'Pebbles',
  message: 'Messages',
  crew: 'Group chats',
  file: 'Files',
  routine: 'Routines',
};
const order: HitKind[] = ['pebble', 'crew', 'message', 'file', 'routine'];

export type SearchSection =
  | { kind: 'roster'; heading: string; entries: RosterEntry[] }
  | { kind: 'content'; heading: string; hits: Hit[] };

/**
 * What the palette lists, top to bottom (DESIGN.md, Search). Pebbles and crews
 * matched on the device come first; server results follow, grouped by kind and
 * without the pebbles and crews already shown. An empty query lists the roster.
 */
export function searchSections({
  filter,
  query,
  matches,
  roster,
  hits,
}: {
  filter: SearchFilter;
  query: string;
  matches: RosterEntry[];
  roster: readonly RosterEntry[];
  hits: Hit[];
}): SearchSection[] {
  const wants = (kind: HitKind) => filter === 'all' || filterKind[filter] === kind;
  const local = query.trim() ? matches : roster;
  const pebbles = wants('pebble') ? local.filter((entry) => entry.kind === 'pebble') : [];
  const crews = wants('crew') ? local.filter((entry) => entry.kind === 'crew') : [];
  const sections: SearchSection[] = [];
  if (pebbles.length) sections.push({ kind: 'roster', heading: 'Pebbles', entries: pebbles });
  if (crews.length) sections.push({ kind: 'roster', heading: 'Group chats', entries: crews });
  const shown = new Set(local.map((entry) => `${entry.kind}:${entry.key}`));
  const content = hits.filter(
    (hit) =>
      wants(hit.kind) &&
      !(hit.kind === 'pebble' && hit.profile && shown.has(`pebble:${hit.profile}`)) &&
      !(hit.kind === 'crew' && hit.room && shown.has(`crew:${String(hit.room.room_id)}`)),
  );
  for (const kind of order) {
    const group = content.filter((hit) => hit.kind === kind);
    if (group.length)
      sections.push({
        kind: 'content',
        heading: sections.some((section) => section.heading === headings[kind])
          ? `More ${headings[kind].toLowerCase()}`
          : headings[kind],
        hits: group,
      });
  }
  return sections;
}
