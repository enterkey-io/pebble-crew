import { moveSection, placeItem, placePebble } from './organization';
import type { Organization, RailDrag } from './organization';

/**
 * Where a dragged sidebar item would land. Input-agnostic: native HTML drag
 * events and touch hold-drag both resolve the pointer into one of these.
 */
export type RailTarget =
  | { kind: 'section'; beforeId: string | undefined }
  | { kind: 'row'; sectionId: string; placementId: string; edge: 'before' | 'after' }
  | { kind: 'container'; sectionId: string };

/** A hovered sidebar element: a section container, optionally a row within it. */
export type RailHover = { sectionId: string; placementId?: string | undefined; lower: boolean };

export function railTarget(
  org: Organization,
  drag: RailDrag,
  hover: RailHover,
): RailTarget | undefined {
  if (drag.kind === 'section') {
    const index = org.sections.findIndex((s) => s.id === hover.sectionId);
    if (index < 0) return;
    const anchor = hover.lower ? org.sections[index + 1]?.id : hover.sectionId;
    const next = moveSection(org, drag.id, anchor);
    if (next.sections.every((s, i) => s.id === org.sections[i]?.id)) return;
    const position = next.sections.findIndex((s) => s.id === drag.id);
    return { kind: 'section', beforeId: next.sections[position + 1]?.id };
  }
  if (!hover.placementId) return { kind: 'container', sectionId: hover.sectionId };
  return {
    kind: 'row',
    sectionId: hover.sectionId,
    placementId: hover.placementId,
    edge: hover.lower ? 'after' : 'before',
  };
}

export function applyRailDrop(org: Organization, drag: RailDrag, target: RailTarget): Organization {
  if (drag.kind === 'section')
    return target.kind === 'section' ? moveSection(org, drag.id, target.beforeId) : org;
  if (target.kind === 'section') return org;
  const section = org.sections.find((s) => s.id === target.sectionId);
  if (!section) return org;
  let before: string | undefined;
  if (target.kind === 'row') {
    const index = section.items.findIndex((i) => i.placementId === target.placementId);
    if (index < 0) return org;
    before = target.edge === 'after' ? section.items[index + 1]?.placementId : target.placementId;
  }
  return drag.kind === 'pebble'
    ? placePebble(org, drag.id, { kind: 'section', id: section.id }, before)
    : placeItem(org, drag.id, section.id, before);
}
