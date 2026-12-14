import type { Row } from '../../conversation';

export type HitKind = 'pebble' | 'message' | 'crew' | 'file' | 'routine';
export type Hit = {
  id: string;
  kind: HitKind;
  title: string;
  snippet: string;
  profile?: string;
  room?: Row;
  item_id?: string;
  bot_id?: string;
};
const kinds: readonly HitKind[] = ['pebble', 'message', 'crew', 'file', 'routine'];

/** Validates a `search.query` reply from the bridge. */
export function parseSearchResult(value: unknown): { hits: Hit[]; coverage: string } {
  if (
    !value ||
    typeof value !== 'object' ||
    !('hits' in value) ||
    !Array.isArray(value.hits) ||
    value.hits.length > 100 ||
    !('coverage' in value) ||
    typeof value.coverage !== 'string'
  )
    throw new Error('Invalid search response');
  const hits = value.hits.map((row: unknown): Hit => {
    if (
      !row ||
      typeof row !== 'object' ||
      !('id' in row) ||
      typeof row.id !== 'string' ||
      !('kind' in row) ||
      !kinds.includes(row.kind as HitKind) ||
      !('title' in row) ||
      typeof row.title !== 'string' ||
      !('snippet' in row) ||
      typeof row.snippet !== 'string'
    )
      throw new Error('Invalid search hit');
    return {
      id: row.id,
      kind: row.kind as HitKind,
      title: row.title,
      snippet: row.snippet,
      ...('item_id' in row && typeof row.item_id === 'string' ? { item_id: row.item_id } : {}),
      ...('bot_id' in row && typeof row.bot_id === 'string' ? { bot_id: row.bot_id } : {}),
      ...('profile' in row && typeof row.profile === 'string' ? { profile: row.profile } : {}),
      ...('room' in row && row.room && typeof row.room === 'object'
        ? { room: row.room as Row }
        : {}),
    };
  });
  return { hits, coverage: value.coverage };
}
