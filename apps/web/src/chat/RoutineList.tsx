import { useState } from 'react';
import { Button } from '../components/ui/button';
import { Switch } from '../components/ui/switch';
import { GroupedList, GroupedRow } from '../ui/GroupedList';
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
      {shown.length > 0 && (
        <GroupedList>
          {shown.map((r) => {
            const id = routineId(r);
            const name = String(r.name ?? 'Routine');
            const enabled = r.enabled !== false && r.paused !== true && r.state !== 'paused';
            return (
              <div key={id} data-routine-id={id}>
                <GroupedRow
                  title={name}
                  description={String(r.schedule_display ?? r.schedule ?? '')}
                  control={
                    <Switch
                      checked={enabled}
                      aria-label={`${enabled ? 'Pause' : 'Resume'} ${name}`}
                      disabled={pending}
                      onCheckedChange={() => onToggle(r)}
                    />
                  }
                />
              </div>
            );
          })}
        </GroupedList>
      )}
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
