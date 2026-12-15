import { useRef, useState } from 'react';
import type { DragEvent, ReactNode } from 'react';
import { motion } from 'motion/react';
import type { WorkspaceBot } from '@hermes-client/protocol';
import { PebbleTile } from '../../ui/PebbleTile';
import { readRailDrag } from '../../ui/organization';
import type { Organization } from '../../ui/organization';
import type { PebblePresence } from '../../ui/avatar-status';
import { useTransitions } from '../../ui/motion';
import type { ChatBot } from './avatars';
import type { Face } from '../../ui/face';
import type { RailRoster } from './roster';

type PinDrag = {
  id: string;
  original: string[];
  order: string[];
  slots: { x: number; y: number }[];
};

/** Big pinned pebbles at the top of the chat list. Tiles reorder by drag or Alt+Arrow. */
export function PinnedPebbles({
  roster,
  organization,
  presence,
  selected,
  online,
  pendingPins,
  face,
  actions,
  onOpen,
  onPin,
  onOrder,
}: {
  roster: RailRoster;
  organization: Organization;
  presence: Record<string, PebblePresence>;
  selected?: string | undefined;
  online: boolean;
  pendingPins: Record<string, boolean>;
  face: Face;
  actions: (bot: ChatBot, children: ReactNode) => ReactNode;
  onOpen: (b: ChatBot) => void;
  onPin: (b: WorkspaceBot, pinned: boolean) => void;
  onOrder: (ids: string[]) => Promise<void>;
}) {
  const { identity, pinned, pins, all, byId } = roster;
  const [preview, setPreview] = useState<string[]>();
  const drag = useRef<PinDrag | undefined>(undefined);
  const transitions = useTransitions();
  if (!pins.length) return null;
  const pinIds = pins.map((b) => identity(b)!.id);
  const displayed = preview
    ? pins.toSorted((a, b) => preview.indexOf(identity(a)!.id) - preview.indexOf(identity(b)!.id))
    : pins;
  function previewDrag(event: DragEvent<HTMLDivElement>) {
    const current = drag.current;
    if (!current) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';
    const grid = event.currentTarget.getBoundingClientRect();
    const x = event.clientX - grid.left,
      y = event.clientY - grid.top;
    let nearest = 0;
    let distance = Infinity;
    for (const [index, slot] of current.slots.entries()) {
      const next = Math.hypot(x - slot.x, y - slot.y);
      if (next < distance) {
        distance = next;
        nearest = index;
      }
    }
    if (current.order.indexOf(current.id) === nearest) return;
    const order = current.original.filter((id) => id !== current.id);
    order.splice(nearest, 0, current.id);
    current.order = order;
    setPreview(order);
  }
  function finishDrag() {
    if (!drag.current) return;
    drag.current = undefined;
    setPreview(undefined);
  }
  function dropDrag(event: DragEvent<HTMLDivElement>) {
    const current = drag.current;
    if (!current) return;
    event.preventDefault();
    event.stopPropagation();
    drag.current = undefined;
    if (current.order.indexOf(current.id) === current.original.indexOf(current.id)) {
      setPreview(undefined);
      return;
    }
    void onOrder(current.order).finally(() => {
      setPreview((value) => (value === current.order ? undefined : value));
    });
  }
  return (
    <div className="pc-pins pinned-pebbles" onDragOver={previewDrag} onDropCapture={dropDrag}>
      {displayed.map((b) => {
        const row = identity(b)!;
        return actions(
          b,
          <motion.div
            layout="position"
            layoutId={`pebble-${row.id}`}
            data-unread-target
            data-unread-chat={row.unread ? `pebble:${row.id}` : undefined}
            draggable
            onDragStartCapture={(event) => {
              if (event.currentTarget.hasAttribute('data-stationary-press')) return;
              event.dataTransfer.setData(
                'application/x-pebble-crew-rail',
                JSON.stringify({ kind: 'pebble', id: row.id }),
              );
              event.dataTransfer.effectAllowed = 'move';
              const grid = event.currentTarget.parentElement;
              if (!grid) return;
              const bounds = grid.getBoundingClientRect();
              const slots = Array.from(grid.querySelectorAll('.pc-pin'), (tile) => {
                const rect = tile.getBoundingClientRect();
                return {
                  x: rect.left + rect.width / 2 - bounds.left,
                  y: rect.top + rect.height / 2 - bounds.top,
                };
              });
              drag.current = { id: row.id, original: pinIds, order: pinIds, slots };
            }}
            onDragEnd={finishDrag}
            onDragOver={(event) => {
              if (event.dataTransfer.types.includes('application/x-pebble-crew-rail'))
                event.preventDefault();
            }}
            onDrop={(event) => {
              event.preventDefault();
              const item = readRailDrag(
                event.dataTransfer.getData('application/x-pebble-crew-rail'),
                organization,
                all.flatMap((bot) => identity(bot)?.id ?? []),
              );
              const targetId =
                item?.kind === 'pebble'
                  ? item.id
                  : item?.kind === 'placement'
                    ? organization.sections
                        .flatMap((s) => s.items)
                        .find((i) => i.placementId === item.id && i.kind === 'pebble')?.id
                    : undefined;
              if (!targetId) return;
              const bot = byId(targetId);
              if (!bot) return;
              if (!pinned(bot)) onPin(identity(bot)!, true);
              const ids = pinIds.filter((id) => id !== targetId),
                position = ids.indexOf(row.id);
              ids.splice(position < 0 ? ids.length : position, 0, targetId);
              void onOrder(ids);
            }}
            onKeyDown={(event) => {
              if (event.altKey && ['ArrowUp', 'ArrowDown'].includes(event.key)) {
                event.preventDefault();
                const ids = [...pinIds],
                  index = ids.indexOf(row.id),
                  next = index + (event.key === 'ArrowUp' ? -1 : 1);
                if (next >= 0 && next < ids.length) {
                  [ids[index], ids[next]] = [ids[next]!, ids[index]!];
                  void onOrder(ids);
                }
              }
            }}
            transition={transitions.spring('gentle')}
            data-dragging={(preview && drag.current?.id === row.id) || undefined}
            data-attention-chat={
              presence[b.profile]?.state === 'attention' ? `pebble:${row.id}` : undefined
            }
            className={`pc-pin pinned-tile ${selected === b.profile ? 'is-selected' : ''}`}
            key={row.id}
          >
            <PebbleTile
              name={b.name}
              title={row.role.title}
              avatar={face(row.id, { large: true })}
              aria-label={`${b.name} ${row.role.title} Bot Chat`}
              aria-current={selected === b.profile ? 'page' : undefined}
              aria-disabled={!online}
              onClick={() => {
                if (online) onOpen(b);
              }}
            >
              {pendingPins[row.id] && (
                <span className="pin-saving sr-only" role="status">
                  Saving pin…
                </span>
              )}
            </PebbleTile>
          </motion.div>,
        );
      })}
    </div>
  );
}
