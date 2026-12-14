import type { RailItem, Section } from './organization';

/** What the sidebar knows about a pebble row. */
export type RailPebble = {
  id: string;
  name: string;
  title: string;
  preview: string;
  pinned: boolean;
  activity: number;
  unread?: boolean;
  attention?: boolean;
};
export type RailGroup = {
  id: string;
  readKey: string;
  name: string;
  preview: string;
  unread: boolean;
  activity: number;
};
export type RailEntry =
  | { kind: 'pebble'; item: RailItem & { kind: 'pebble' }; pebble: RailPebble }
  | { kind: 'group'; item: RailItem & { kind: 'group' }; group: RailGroup | undefined };

/**
 * A section's visible rows, most recent first. A pinned pebble shows in the pins,
 * so its own placement is skipped unless it is an explicit shortcut. The full
 * sidebar and the narrow avatar rail both list rows from here.
 */
export function sectionEntries(
  section: Section,
  pebbles: RailPebble[],
  groups: RailGroup[],
): RailEntry[] {
  const pebbleById = new Map(pebbles.map((pebble) => [pebble.id, pebble]));
  const groupByKey = new Map(groups.map((group) => [`${group.id}:${group.readKey}`, group]));
  const groupActivity = new Map(groups.map((group) => [group.readKey, group.activity]));
  const activity = (item: RailItem) =>
    (item.kind === 'pebble'
      ? pebbleById.get(item.id)?.activity
      : groupActivity.get(item.readKey)) ?? 0;
  return section.items
    .toSorted((left, right) => activity(right) - activity(left))
    .flatMap((item): RailEntry[] => {
      if (item.kind === 'pebble') {
        const pebble = pebbleById.get(item.id);
        return pebble && (!pebble.pinned || item.shortcut)
          ? [{ kind: 'pebble', item, pebble }]
          : [];
      }
      return [{ kind: 'group', item, group: groupByKey.get(`${item.id}:${item.readKey}`) }];
    });
}
