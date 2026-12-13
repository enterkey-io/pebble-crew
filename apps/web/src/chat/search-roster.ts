// Pebbles-first search (DESIGN.md, Interaction patterns): every keystroke
// filters the owner's pebbles and crews on the device, with no server round
// trip, so a long roster is one or two letters from any chat.

export type RosterEntry = {
  kind: 'pebble' | 'crew';
  /** Profile for a pebble, room id for a crew. */
  key: string;
  name: string;
  /** Role title for a pebble; empty for a crew. */
  role: string;
};

const fold = (text: string) => text.normalize('NFKD').replace(/\p{M}/gu, '').toLocaleLowerCase();

const words = (text: string) => text.split(/[^\p{L}\p{N}]+/u).filter(Boolean);

/** Lower is better; undefined means no match. */
function rank(entry: RosterEntry, query: string): number | undefined {
  const name = fold(entry.name),
    role = fold(entry.role);
  if (name.startsWith(query)) return 0;
  if (words(name).some((word) => word.startsWith(query))) return 1;
  if (words(role).some((word) => word.startsWith(query))) return 2;
  if (name.includes(query)) return 3;
  return undefined;
}

export function matchRoster(entries: readonly RosterEntry[], query: string, limit = 8) {
  const folded = fold(query.trim());
  if (!folded) return [];
  return entries
    .flatMap((entry) => {
      const score = rank(entry, folded);
      return score === undefined ? [] : [{ entry, score }];
    })
    .sort((a, b) => a.score - b.score || a.entry.name.localeCompare(b.entry.name))
    .slice(0, limit)
    .map(({ entry }) => entry);
}

/** The openable pebbles (with their role titles) and crews, in rail order. */
export function searchRoster(
  bots: readonly { profile: string; name: string; hidden?: boolean | undefined }[],
  identities: readonly { profile: string; role: { title: string } }[],
  rooms: readonly { room_id?: unknown; name?: unknown }[],
): RosterEntry[] {
  const roles = new Map(identities.map((bot) => [bot.profile, bot.role.title]));
  return [
    ...bots
      .filter((bot) => !bot.hidden)
      .map((bot): RosterEntry => ({
        kind: 'pebble',
        key: bot.profile,
        name: bot.name,
        role: roles.get(bot.profile) ?? '',
      })),
    ...rooms.map((room): RosterEntry => ({
      kind: 'crew',
      key: String(room.room_id),
      name: typeof room.name === 'string' && room.name ? room.name : 'Group chat',
      role: '',
    })),
  ];
}
