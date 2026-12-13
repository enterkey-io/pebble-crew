import { useMemo, useRef, useState } from 'react';
import type { Dispatch, SetStateAction } from 'react';
import { applyRailDrop, railTarget } from './rail-drop';
import type { RailHover, RailTarget } from './rail-drop';
import type { DragHandlers, HoldDrag, Point } from './hold-drag';
import { readRailDrag } from './organization';
import type { Organization, RailDrag } from './organization';

/** Element attributes that let a touch drag find its source and targets by hit testing. */
export const railDragAttribute = 'data-rail-drag';
const sectionAttribute = 'data-rail-section';
const rowAttribute = 'data-rail-row';

export function railSourceProps(item: RailDrag) {
  return { [railDragAttribute]: JSON.stringify(item) };
}
export function railTargetProps(sectionId: string, placementId?: string) {
  return placementId ? { [rowAttribute]: placementId } : { [sectionAttribute]: sectionId };
}

/**
 * One drag state for the organization rail, shared by its input adapters:
 * native HTML drag events (mouse, trackpad) and touch hold-drag.
 * Only a drop saves; hover previews and cancelled drags never do.
 */
export function useRailDrag({
  org,
  pebbles,
  pinned,
  onChange,
  onPin,
}: {
  org: Organization;
  pebbles: string[];
  pinned: string[];
  onChange: Dispatch<SetStateAction<Organization>>;
  onPin: (id: string) => void;
}) {
  const [dragging, setDragging] = useState<RailDrag>(),
    [target, setTarget] = useState<RailTarget>();
  const latest = useRef({ org, dragging, target, pebbles, pinned, onChange, onPin });
  latest.current = { org, dragging, target, pebbles, pinned, onChange, onPin };
  const handlers = useMemo(() => {
    const begin = (item: RailDrag) => {
      latest.current.dragging = item;
      latest.current.target = undefined;
      setDragging(item);
      setTarget(undefined);
    };
    const preview = (next: RailTarget | undefined) => {
      latest.current.target = next;
      setTarget(next);
    };
    const hover = (value: RailHover) => {
      const { org, dragging } = latest.current;
      if (dragging) preview(railTarget(org, dragging, value));
    };
    const end = () => {
      latest.current.dragging = undefined;
      latest.current.target = undefined;
      setDragging(undefined);
      setTarget(undefined);
    };
    const drop = (item: RailDrag | undefined, at = latest.current.target) => {
      const { pinned, onChange, onPin } = latest.current;
      end();
      if (!item || !at) return;
      if (item.kind === 'pebble' && pinned.includes(item.id)) onPin(item.id);
      onChange((current) => applyRailDrop(current, item, at));
    };
    const read = (raw: string) => readRailDrag(raw, latest.current.org, latest.current.pebbles);
    /** Touch adapter: resolve the finger to the rail element below it. */
    const holdDrag: HoldDrag = {
      begin(source): DragHandlers | undefined {
        const item = read(source.getAttribute(railDragAttribute) ?? '');
        if (!item) return;
        begin(item);
        return {
          move: (point) => {
            const value = hoverAt(source.ownerDocument, item, point);
            // Gaps and spacing inside the rail keep the preview; leaving the rail clears it.
            if (value === 'keep') return;
            if (value) hover(value);
            else preview(undefined);
          },
          drop: () => drop(item),
          cancel: end,
        };
      },
    };
    return { begin, hover, preview, end, drop, read, holdDrag };
  }, []);
  return { ...handlers, dragging, target };
}

function hoverAt(document: Document, item: RailDrag, point: Point): RailHover | 'keep' | undefined {
  const hit = document.elementFromPoint(point.x, point.y);
  if (!hit) return;
  if (hit.closest('.pc-section-insertion')) return 'keep';
  const row = item.kind === 'section' ? null : hit.closest(`[${rowAttribute}]`);
  const section = hit.closest(`[${sectionAttribute}]`);
  const box = (row ?? section)?.getBoundingClientRect();
  if (!section || !box) return hit.closest('.pc-section-stack') ? 'keep' : undefined;
  return {
    sectionId: section.getAttribute(sectionAttribute)!,
    placementId: row?.getAttribute(rowAttribute) ?? undefined,
    lower: point.y > box.top + box.height / 2,
  };
}
