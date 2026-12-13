import { Target } from 'lucide-react';
import { Users } from 'lucide-react';
import { CrewFaces } from '../ui/CrewFaces';
import { useId, useRef } from 'react';
import type { DragEvent } from 'react';
import { PebbleTile } from '../ui/PebbleTile';
import { Button } from '../components/ui/button';
import { useState } from 'react';
import type { Dispatch, SetStateAction } from 'react';
import { LayoutGroup, motion } from 'motion/react';
import {
  Search,
  Plus,
  X,
  Settings2,
  Network,
  Eye,
  EyeOff,
  LogOut,
  PanelsTopLeft,
} from 'lucide-react';
import { ToggleGroup, ToggleGroupItem } from '../components/ui/toggle-group';
import { ConversationDomain } from '@hermes-client/protocol';
import type { WorkCatalog } from '@hermes-client/protocol';
import { AgentAvatar } from '../AgentAvatar';
import { ContextActions, Menu } from '../ui/primitives';
import type { ReactNode } from 'react';
import type { MenuItem } from '../ui/primitives';
import { IconButton } from '../components/ui/icon-button';
import { OrganizationRail, OrganizationDialog, pebblePlacementItems } from '../ui/OrganizationRail';
import type { RailGroup } from '../ui/OrganizationRail';
import { NavigationItem } from '../ui/NavigationItem';
import { SidebarSignalJump, useSidebarSignals } from '../ui/sidebar-unread';
import { Item, ItemMedia, ItemContent, ItemTitle, ItemDescription } from '../components/ui/item';
import { readRailDrag } from '../ui/organization';
import type { Organization, OrganizationEditor } from '../ui/organization';
import type { WorkspaceSnapshot as WorkspaceState, WorkspaceBot } from '@hermes-client/protocol';
import type { SessionClient } from '@hermes-client/protocol';
import type { Activity } from '../avatar-lab/engine';
import type { PebblePresence } from '../ui/avatar-status';
import type { Row } from '../conversation';
import { PersonalAvatar } from '../OwnerPhoto';
import { previewText } from './preview-text';
import { useTransitions } from '../ui/motion';
export type ChatBot = {
  profile: string;
  name: string;
  description: string;
  canonical: boolean;
  id?: string;
  preview?: string;
  hidden?: boolean;
};
export function PebbleAvatar({
  bot,
  workspace,
  client,
  presence,
  large,
  mainBadge = true,
  animated = true,
}: {
  bot: ChatBot;
  workspace?: WorkspaceState | undefined;
  client: SessionClient;
  presence?: PebblePresence | undefined;
  large?: boolean | undefined;
  mainBadge?: boolean;
  animated?: boolean;
}) {
  const identity = workspace?.bots.find((b) => b.profile === bot.profile);
  return identity ? (
    <AgentAvatar
      animated={animated}
      id={identity.id}
      profile={bot.profile}
      client={client}
      look={identity.appearance}
      orchestrator={mainBadge && workspace?.orchestrator === bot.profile}
      unread={presence?.unread ?? false}
      state={presence?.state ?? 'ready'}
      large={large ?? false}
      revision={workspace?.revision}
    />
  ) : (
    <span className="avatar">{bot.name.slice(0, 1)}</span>
  );
}
export function CrewAvatar({
  room,
  workspace,
  client,
  active = true,
  state,
}: {
  room: Row;
  workspace?: WorkspaceState | undefined;
  client: SessionClient;
  active?: boolean;
  state?: Activity | undefined;
}) {
  const members = Array.isArray(room.members) ? room.members : [];
  const profiles = members
    .map((m) =>
      typeof m === 'string' ? m : String(m.profile ?? m.profile_name ?? m.member_id ?? ''),
    )
    .map((p) => (p === 'hermes' ? 'default' : p));
  return (
    <CrewFaces
      members={profiles}
      face={(profile, animated) => {
        const bot = workspace?.bots.find((b) => b.profile === profile);
        return bot ? (
          <AgentAvatar
            id={bot.id}
            look={bot.appearance}
            state={animated ? (state ?? 'ready') : 'ready'}
            unread={animated && room.unread === true}
            client={client}
            profile={profile}
            revision={workspace?.revision}
            animated={animated && active}
          />
        ) : (
          <Users aria-hidden="true" />
        );
      }}
    />
  );
}

export function Rail({
  appTitle,
  phone = false,
  active = true,
  bots,
  rooms,
  workspace,
  client,
  selected,
  presence,
  online,
  pinOrder,
  onOpen,
  onRoom,
  onDeleteGroup,
  onAdd,
  onEdit,
  pendingPins,
  onSettings,
  onOrgChart,
  onPin,
  onVisibility,
  onDelete,
  onOrder,
  onLogout,
  owner,
  onClose,
  organization,
  onOrganization,
  onSearch,
  area,
  onArea,
  catalog,
  selectedBoard,
  onBoard,
  onNewProject,
  onNewTask,
}: {
  appTitle: string;
  phone?: boolean;
  active?: boolean;
  bots: ChatBot[];
  rooms: Row[];
  workspace?: WorkspaceState | undefined;
  client: SessionClient;
  selected?: string | undefined;
  presence: Record<string, PebblePresence>;
  online: boolean;
  pinOrder: string[];
  onOpen: (b: ChatBot) => void;
  onRoom: (r: Row) => void;
  onDeleteGroup: (group: RailGroup) => void;
  onAdd: () => void;
  onEdit: (profile: string) => void;
  pendingPins: Record<string, boolean>;
  onSettings: () => void;
  onOrgChart: () => void;
  onPin: (b: WorkspaceBot, pinned: boolean) => void;
  onVisibility: (b: WorkspaceBot, hidden: boolean) => void;
  onDelete: (b: WorkspaceBot) => void;
  onOrder: (ids: string[]) => Promise<void>;
  onLogout: () => void;
  owner: boolean;
  onClose?: (() => void) | undefined;
  organization: Organization;
  onOrganization: Dispatch<SetStateAction<Organization>>;
  onSearch: () => void;
  area: 'chat' | 'tasks';
  onArea: (area: 'chat' | 'tasks') => void;
  catalog: WorkCatalog | undefined;
  selectedBoard: string;
  onBoard: (board: string) => void;
  onNewProject: () => void;
  onNewTask: () => void;
}) {
  const tasksEnabled = workspace?.features?.tasks !== false;
  const scroll = useRef<HTMLDivElement>(null);
  const header = useRef<HTMLDivElement>(null);
  const footer = useRef<HTMLElement>(null);
  const signals = useSidebarSignals({ scroll, header, footer, enabled: active && area === 'chat' });
  const [hidden, setHidden] = useState(false),
    [editor, setEditor] = useState<OrganizationEditor | null>(null);
  const [pinPreview, setPinPreview] = useState<string[]>();
  const pinDrag = useRef<
    | {
        id: string;
        original: string[];
        order: string[];
        slots: { x: number; y: number }[];
      }
    | undefined
  >(undefined);
  const transitions = useTransitions();
  const identity = (bot: ChatBot) => workspace?.bots.find((b) => b.profile === bot.profile);
  const pinned = (bot: ChatBot) => {
    const b = identity(bot);
    return !!b?.pinned || (!b?.pin_configured && workspace?.orchestrator === bot.profile);
  };
  const all =
    hidden && workspace
      ? [
          ...bots,
          ...workspace.bots.filter(
            (b) => b.managed && b.hidden && !bots.some((p) => p.profile === b.profile),
          ),
        ]
      : bots;
  const pins = all
    .filter((b) => !b.hidden && pinned(b))
    .sort((a, b) => {
      const ai = pinOrder.indexOf(identity(a)?.id ?? ''),
        bi = pinOrder.indexOf(identity(b)?.id ?? '');
      return (ai < 0 ? 999 : ai) - (bi < 0 ? 999 : bi);
    });
  const byId = (id: string) => all.find((b) => identity(b)?.id === id);
  const railId = useId();
  const face = (id: string, large = false, animated = true) => {
    const bot = byId(id);
    return bot ? (
      <PebbleAvatar
        bot={bot}
        workspace={workspace}
        client={client}
        presence={presence[bot.profile]}
        large={large}
        animated={animated && active}
      />
    ) : null;
  };
  const pinIds = pins.map((b) => identity(b)!.id);
  const displayedPins = pinPreview
    ? pins.toSorted(
        (a, b) => pinPreview.indexOf(identity(a)!.id) - pinPreview.indexOf(identity(b)!.id),
      )
    : pins;
  function previewPinDrag(event: DragEvent<HTMLDivElement>) {
    const drag = pinDrag.current;
    if (!drag) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';
    const grid = event.currentTarget.getBoundingClientRect();
    const x = event.clientX - grid.left,
      y = event.clientY - grid.top;
    let nearest = 0;
    let distance = Infinity;
    for (const [index, slot] of drag.slots.entries()) {
      const next = Math.hypot(x - slot.x, y - slot.y);
      if (next < distance) {
        distance = next;
        nearest = index;
      }
    }
    if (drag.order.indexOf(drag.id) === nearest) return;
    const order = drag.original.filter((id) => id !== drag.id);
    order.splice(nearest, 0, drag.id);
    drag.order = order;
    setPinPreview(order);
  }
  function finishPinDrag() {
    if (!pinDrag.current) return;
    pinDrag.current = undefined;
    setPinPreview(undefined);
  }
  function dropPinDrag(event: DragEvent<HTMLDivElement>) {
    const drag = pinDrag.current;
    if (!drag) return;
    event.preventDefault();
    event.stopPropagation();
    pinDrag.current = undefined;
    if (drag.order.indexOf(drag.id) === drag.original.indexOf(drag.id)) {
      setPinPreview(undefined);
      return;
    }
    void onOrder(drag.order).finally(() => {
      setPinPreview((current) => (current === drag.order ? undefined : current));
    });
  }
  const accountMenu = (
    <Menu
      label="Your account"
      placement="account"
      items={[
        { label: 'Org chart', icon: Network, action: onOrgChart },
        { label: 'Settings', icon: Settings2, action: onSettings },
        {
          label: hidden ? 'Hide hidden pebbles' : 'Show hidden pebbles',
          icon: hidden ? Eye : EyeOff,
          action: () => setHidden(!hidden),
        },
        { label: owner ? 'Sign out' : 'Disconnect', icon: LogOut, action: onLogout },
      ]}
    >
      <span className="account-avatar">
        <PersonalAvatar />
        <span
          className="connection-status"
          data-online={online}
          role="img"
          aria-label={online ? 'Hermes connected' : 'Reconnecting…'}
        />
      </span>
    </Menu>
  );
  const controls = (bot: ChatBot, children: ReactNode, placementId?: string) => {
    const b = identity(bot);
    if (!b) return children;
    const items: MenuItem[] = [
      {
        label: pinned(bot) ? 'Unpin' : 'Pin',
        action: () => onPin(b, !pinned(bot)),
        disabled: !!pendingPins[b.id] || !online,
      },
      { label: 'Edit pebble', action: () => onEdit(b.profile) },
      ...pebblePlacementItems(organization, b.id, onOrganization, setEditor, placementId),
      {
        label: bot.hidden ? 'Unhide' : 'Hide',
        action: () => onVisibility(b, !bot.hidden),
        disabled: !online,
      },
    ];
    if (b.profile !== 'default' && workspace?.orchestrator !== b.profile)
      items.push({ label: 'Delete…', action: () => onDelete(b), danger: true, disabled: !online });
    return (
      <ContextActions key={placementId ?? b.id} label={`Actions for ${bot.name}`} items={items}>
        {children}
      </ContextActions>
    );
  };
  return (
    <>
      <div className="pc-rail-top" ref={header}>
        <div className="pc-rail-header rail-toolbar">
          <span className="pc-wordmark" title={appTitle}>
            {appTitle}
          </span>
          <IconButton label="Search Pebble Crew" icon={Search} onClick={onSearch} />
          <Menu
            label="New"
            placement="toolbar"
            disabled={!online}
            items={[
              { label: 'New pebble', action: onAdd },
              { label: 'New group chat', action: () => setEditor({ kind: 'new-group-chat' }) },
              { label: 'New section', action: () => setEditor({ kind: 'new-section' }) },
              ...(tasksEnabled && client.supportsProjects
                ? [
                    { label: 'New task', action: onNewTask, disabled: !catalog },
                    { label: 'New project board', action: onNewProject, disabled: !catalog },
                  ]
                : []),
            ]}
          >
            <Plus />
          </Menu>
          {onClose && !phone && (
            <IconButton
              className="pc-nav-close"
              label="Close navigation"
              icon={X}
              onClick={onClose}
            />
          )}
        </div>
        {tasksEnabled && client.supportsProjects && (
          <ToggleGroup
            type="single"
            className="pc-area-switch w-auto"
            variant="segmented"
            aria-label="App area"
            value={area}
            onValueChange={(value) => {
              if (value === 'chat' || value === 'tasks') onArea(value);
            }}
          >
            <ToggleGroupItem value="chat">Chat</ToggleGroupItem>
            <ToggleGroupItem value="tasks">Tasks</ToggleGroupItem>
          </ToggleGroup>
        )}
        {signals.attention.above ? (
          <SidebarSignalJump
            kind="attention"
            direction="above"
            onClick={() => signals.jump('attention', 'above')}
          />
        ) : signals.unread.above ? (
          <SidebarSignalJump
            kind="unread"
            direction="above"
            onClick={() => signals.jump('unread', 'above')}
          />
        ) : null}
      </div>
      <div className="pc-rail-scroll rail-scroll" ref={scroll}>
        {area === 'tasks' ? (
          <nav aria-label="Project boards" className="grid content-start gap-1">
            {catalog?.capabilities.plans && (
              <NavigationItem
                className="min-h-12 px-3 mb-3 max-md:min-h-12"
                title="Plans"
                media={<Target className="size-4 text-muted-foreground" />}
                aria-current={selectedBoard === '$plans' ? 'page' : undefined}
                onClick={() => onBoard('$plans')}
              />
            )}
            {catalog?.boards.map((board) => (
              <NavigationItem
                key={board.slug}
                className="min-h-12 px-3 max-md:min-h-12"
                title={board.name}
                media={<PanelsTopLeft className="size-4 text-muted-foreground" />}
                aria-current={board.slug === selectedBoard ? 'page' : undefined}
                onClick={() => onBoard(board.slug)}
                action={
                  board.count > 0 ? <span className="text-xs">{board.count}</span> : undefined
                }
              />
            ))}
          </nav>
        ) : (
          <LayoutGroup id={railId}>
            <nav aria-label="Pebbles">
              {!!pins.length && (
                <div
                  className="pc-pins pinned-pebbles"
                  onDragOver={previewPinDrag}
                  onDropCapture={dropPinDrag}
                >
                  {displayedPins.map((b) =>
                    controls(
                      b,
                      <motion.div
                        layout="position"
                        layoutId={`pebble-${identity(b)!.id}`}
                        data-unread-target
                        data-unread-chat={
                          identity(b)?.unread ? `pebble:${identity(b)!.id}` : undefined
                        }
                        draggable
                        onDragStartCapture={(event) => {
                          if (event.currentTarget.hasAttribute('data-stationary-press')) return;
                          event.dataTransfer.setData(
                            'application/x-pebble-crew-rail',
                            JSON.stringify({ kind: 'pebble', id: identity(b)!.id }),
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
                          pinDrag.current = {
                            id: identity(b)!.id,
                            original: pinIds,
                            order: pinIds,
                            slots,
                          };
                        }}
                        onDragEnd={finishPinDrag}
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
                                    .find((i) => i.placementId === item.id && i.kind === 'pebble')
                                    ?.id
                                : undefined;
                          if (!targetId) return;
                          const bot = byId(targetId);
                          if (!bot) return;
                          if (!pinned(bot)) onPin(identity(bot)!, true);
                          const ids = pinIds.filter((id) => id !== targetId),
                            position = ids.indexOf(identity(b)!.id);
                          ids.splice(position < 0 ? ids.length : position, 0, targetId);
                          void onOrder(ids);
                        }}
                        onKeyDown={(event) => {
                          if (event.altKey && ['ArrowUp', 'ArrowDown'].includes(event.key)) {
                            event.preventDefault();
                            const ids = [...pinIds],
                              index = ids.indexOf(identity(b)!.id),
                              next = index + (event.key === 'ArrowUp' ? -1 : 1);
                            if (next >= 0 && next < ids.length) {
                              [ids[index], ids[next]] = [ids[next]!, ids[index]!];
                              void onOrder(ids);
                            }
                          }
                        }}
                        transition={transitions.spring('gentle')}
                        data-dragging={
                          (pinPreview && pinDrag.current?.id === identity(b)!.id) || undefined
                        }
                        data-attention-chat={
                          presence[b.profile]?.state === 'attention'
                            ? `pebble:${identity(b)?.id}`
                            : undefined
                        }
                        className={`pc-pin pinned-tile ${selected === b.profile ? 'is-selected' : ''}`}
                        key={identity(b)?.id ?? b.profile}
                      >
                        <PebbleTile
                          name={b.name}
                          title={identity(b)?.role.title ?? ''}
                          avatar={face(identity(b)!.id, true)}
                          aria-label={`${b.name} ${identity(b)?.role.title ?? ''} Bot Chat`}
                          aria-current={selected === b.profile ? 'page' : undefined}
                          aria-disabled={!online}
                          onClick={() => {
                            if (online) onOpen(b);
                          }}
                        >
                          {pendingPins[identity(b)?.id ?? ''] && (
                            <span className="pin-saving sr-only" role="status">
                              Saving pin…
                            </span>
                          )}
                        </PebbleTile>
                      </motion.div>,
                    ),
                  )}
                </div>
              )}
              <OrganizationRail
                org={organization}
                onChange={onOrganization}
                pebbles={all
                  .filter((b) => !b.hidden)
                  .flatMap((b) => {
                    const row = identity(b);
                    return row
                      ? [
                          {
                            id: row.id,
                            name: b.name,
                            title: row.role.title,
                            preview: previewText(
                              b.preview || row.preview || row.role.description || '@' + row.handle,
                            ),
                            pinned: pinned(b),
                            activity: row.last_activity ?? 0,
                            unread: !!row.unread,
                            attention: presence[b.profile]?.state === 'attention',
                          },
                        ]
                      : [];
                  })}
                activeId={all.find((b) => b.profile === selected)?.id ?? selected ?? ''}
                face={face}
                onOpenPebble={(id) => {
                  const b = byId(id);
                  if (b && online) onOpen(b);
                }}
                onDeleteGroup={
                  online && owner && client.supportsRoomDisband ? onDeleteGroup : undefined
                }
                onEditOrganization={setEditor}
                onPin={(id) => {
                  const b = byId(id),
                    row = b && identity(b);
                  if (b && row) onPin(row, !pinned(b));
                }}
                groups={rooms.map((room) => ({
                  id: String(room.room_id),
                  readKey: String(room.read_key),
                  name: String(room.name ?? 'Group chat'),
                  preview: previewText(String(room.preview ?? '')),
                  unread: !!room.unread,
                  activity: typeof room.updated_at === 'number' ? room.updated_at : 0,
                }))}
                groupFace={(id, readKey) => {
                  const room = rooms.find((r) => r.room_id === id && r.read_key === readKey);
                  return room ? (
                    <CrewAvatar room={room} workspace={workspace} client={client} active={active} />
                  ) : (
                    <Users aria-hidden="true" />
                  );
                }}
                onOpenGroup={(id, readKey) => {
                  const room = rooms.find((r) => r.room_id === id && r.read_key === readKey);
                  if (room) onRoom(room);
                }}
                actions={(id, children, placementId) => {
                  const b = byId(id);
                  return b ? controls(b, children, placementId) : children;
                }}
                openLabel={(pebble) => `${pebble.name} ${pebble.title} ${pebble.preview} Bot Chat`}
              />
              {hidden &&
                all
                  .filter((b) => b.hidden)
                  .map((b) =>
                    controls(
                      b,
                      <div className="pc-row" key={b.id}>
                        <Item size="xs" className="min-h-16 flex-nowrap gap-2.5">
                          <ItemMedia className="group-has-data-[slot=item-description]/item:self-center group-has-data-[slot=item-description]/item:translate-y-0">
                            {face(b.id!)}
                          </ItemMedia>
                          <ItemContent>
                            <ItemTitle>{b.name}</ItemTitle>
                            {pendingPins[identity(b)?.id ?? ''] && (
                              <span className="pin-saving sr-only" role="status">
                                Saving pin…
                              </span>
                            )}
                            <ItemDescription>Hidden</ItemDescription>
                          </ItemContent>
                        </Item>
                      </div>,
                    ),
                  )}
            </nav>
            {!all.length && (
              <div className="rail-empty">
                <p>No pebbles yet.</p>
                <Button variant="quiet" onClick={onAdd}>
                  Add existing agents
                </Button>
              </div>
            )}
          </LayoutGroup>
        )}
      </div>
      <footer className="pc-rail-footer" ref={footer}>
        {signals.attention.below ? (
          <SidebarSignalJump
            kind="attention"
            direction="below"
            onClick={() => signals.jump('attention', 'below')}
          />
        ) : signals.unread.below ? (
          <SidebarSignalJump
            kind="unread"
            direction="below"
            onClick={() => signals.jump('unread', 'below')}
          />
        ) : null}
        {accountMenu}
      </footer>
      <OrganizationDialog
        editor={editor}
        org={organization}
        pebbles={
          workspace?.bots.filter((b) => b.enrolled && b.available !== false && !b.hidden) ?? []
        }
        face={face}
        onCreateGroup={async ({ id, name, members }) => {
          const profiles = members.map((id) => workspace?.bots.find((b) => b.id === id)?.profile);
          if (profiles.some((profile) => !profile))
            throw new Error('A selected pebble is no longer available');
          const room = await new ConversationDomain(client).createGroup(
            id,
            name,
            profiles.filter((profile) => profile !== undefined),
          );
          onRoom(room);
        }}
        onChange={onOrganization}
        onClose={() => setEditor(null)}
      />
    </>
  );
}
