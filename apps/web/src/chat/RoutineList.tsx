import { useState } from 'react';
import { Item, ItemContent, ItemTitle, ItemDescription } from '../components/ui/item';
import { Button } from '../components/ui/button';
import { Switch } from '../components/ui/switch';
import type { Row } from '../conversation';

/** Routines shown before "Show all" (design/components/5-surfaces.md#details-panel). */
export const ROUTINE_PREVIEW = 5;

export const routineId = (r: Row) => String(r.id ?? r.job_id ?? '');

/**
 * A pebble's routines in the details panel. A long list shows the first few and
 * a "Show all" toggle, so About and anything below stay in reach. A routine
 * opened from search is always shown.
 */
export function RoutineList({
  routines,
  focusId,
  pending,
  onToggle,
}: {
  routines: Row[];
  focusId?: string | undefined;
  pending: boolean;
  onToggle: (r: Row) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const focusHidden = routines.findIndex((r) => routineId(r) === focusId) >= ROUTINE_PREVIEW;
  const all = expanded || focusHidden;
  const shown = all ? routines : routines.slice(0, ROUTINE_PREVIEW);
  return (
    <div className="routine-list">
      {shown.map((r) => {
        const id = routineId(r);
        const enabled = r.enabled !== false && r.paused !== true && r.state !== 'paused';
        return (
          <Item className="pc-routine routine flex-nowrap px-0" key={id} data-routine-id={id}>
            <ItemContent>
              <ItemTitle>{String(r.name ?? 'Routine')}</ItemTitle>
              <ItemDescription className="text-xs">
                {String(r.schedule_display ?? r.schedule ?? '')}
              </ItemDescription>
            </ItemContent>
            <Switch
              checked={enabled}
              aria-label={`${enabled ? 'Pause' : 'Resume'} ${String(r.name ?? 'routine')}`}
              disabled={pending}
              onCheckedChange={() => onToggle(r)}
            />
          </Item>
        );
      })}
      {routines.length > ROUTINE_PREVIEW && !focusHidden && (
        <Button
          variant="ghost"
          size="sm"
          className="pc-routine-more"
          aria-expanded={expanded}
          onClick={() => setExpanded((value) => !value)}
        >
          {expanded ? 'Show fewer' : `Show all ${routines.length}`}
        </Button>
      )}
      {!routines.length && <p className="empty-note">No routines yet.</p>}
    </div>
  );
}
