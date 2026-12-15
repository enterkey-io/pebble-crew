import { useId, useRef, useState } from 'react';
import type { Dispatch, ReactNode, SetStateAction } from 'react';
import { LayoutGroup } from 'motion/react';
import { Users } from 'lucide-react';
import { ConversationDomain } from '@hermes-client/protocol';
import type {
  WorkCatalog,
  WorkspaceSnapshot as WorkspaceState,
  WorkspaceBot,
  SessionClient,
} from '@hermes-client/protocol';
import { Button } from '../components/ui/button';
import { ContextActions } from '../ui/primitives';
import type { MenuItem } from '../ui/primitives';
import { OrganizationRail, OrganizationDialog, pebblePlacementItems } from '../ui/OrganizationRail';
import type { RailGroup } from '../ui/OrganizationRail';
import { sectionEntries } from '../ui/rail-entries';
import type { RailPebble } from '../ui/rail-entries';
import { SidebarSignalJump, useSidebarSignals } from '../ui/sidebar-unread';
import { Item, ItemMedia, ItemContent, ItemTitle, ItemDescription } from '../components/ui/item';
import type { Organization, OrganizationEditor } from '../ui/organization';
import type { PebblePresence } from '../ui/avatar-status';
import type { Row } from '../conversation';
import { previewText } from './preview-text';
import { PebbleAvatar, CrewAvatar } from './rail/avatars';
import type { ChatBot } from './rail/avatars';
import type { Face } from '../ui/face';
import { railRoster } from './rail/roster';
import { AccountMenu } from './rail/AccountMenu';
import { AccountFooter } from './rail/AccountFooter';
import { PinnedPebbles } from './rail/PinnedPebbles';
import { RailHeader } from './rail/RailHeader';
import { TaskBoards } from './rail/TaskBoards';
import { SearchDock } from './rail/SearchDock';
import { AvatarRail } from './rail/AvatarRail';

/**
 * The chat list: header, pinned pebbles, sections and the account footer. A folded
 * desktop sidebar shows the same chats as a single column of avatars.
 */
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
  fold,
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
  /** Desktop only: whether the sidebar is folded into the avatar rail. */
  fold?: { folded: boolean; onFold: () => void; onUnfold: () => void } | undefined;
}) {
  const tasksEnabled = workspace?.features?.tasks !== false;
  const scroll = useRef<HTMLDivElement>(null);
  const header = useRef<HTMLDivElement>(null);
  const footer = useRef<HTMLElement>(null);
  const signals = useSidebarSignals({ scroll, header, footer, enabled: active && area === 'chat' });
  const [hidden, setHidden] = useState(false),
    [editor, setEditor] = useState<OrganizationEditor | null>(null);
  const roster = railRoster({ bots, workspace, pinOrder, showHidden: hidden });
  const { identity, pinned, all, byId } = roster;
  const railId = useId();
  const face: Face = (id, { large = false, animated = true, unreadBadge = true } = {}) => {
    const bot = byId(id);
    const live = presence[bot?.profile ?? ''];
    return bot ? (
      <PebbleAvatar
        bot={bot}
        workspace={workspace}
        client={client}
        presence={unreadBadge || !live ? live : { ...live, unread: false }}
        large={large}
        animated={animated && active}
      />
    ) : null;
  };
  const account = (
    <AccountMenu
      online={online}
      owner={owner}
      showHidden={hidden}
      onShowHidden={setHidden}
      onOrgChart={onOrgChart}
      onSettings={onSettings}
      onLogout={onLogout}
    />
  );
  // Both phone pages are never visible together, so nothing in the list looks selected.
  const current = phone ? undefined : selected;
  const projects = tasksEnabled && client.supportsProjects;
  const newItems: MenuItem[] = [
    { label: 'New pebble', action: onAdd },
    { label: 'New group chat', action: () => setEditor({ kind: 'new-group-chat' }) },
    { label: 'New section', action: () => setEditor({ kind: 'new-section' }) },
    ...(projects
      ? [
          { label: 'New task', action: onNewTask, disabled: !catalog },
          { label: 'New project board', action: onNewProject, disabled: !catalog },
        ]
      : []),
  ];
  const railPebbles: RailPebble[] = all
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
    });
  const railGroups: RailGroup[] = rooms.map((room) => ({
    id: String(room.room_id),
    readKey: String(room.read_key),
    name: String(room.name ?? 'Group chat'),
    preview: previewText(String(room.preview ?? '')),
    unread: !!room.unread,
    activity: typeof room.updated_at === 'number' ? room.updated_at : 0,
  }));
  const room = (id: string, readKey: string) =>
    rooms.find((r) => r.room_id === id && r.read_key === readKey);
  const groupFace = (id: string, readKey: string, { unreadBadge = true } = {}) => {
    const found = room(id, readKey);
    return found ? (
      <CrewAvatar
        room={found}
        workspace={workspace}
        client={client}
        active={active}
        unreadBadge={unreadBadge}
      />
    ) : (
      <Users aria-hidden="true" />
    );
  };
  const openGroup = (id: string, readKey: string) => {
    const found = room(id, readKey);
    if (found) onRoom(found);
  };
  const openPebble = (id: string) => {
    const b = byId(id);
    if (b && online) onOpen(b);
  };
  const activeId = all.find((b) => b.profile === current)?.id ?? current;
  const dialog = (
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
  );
  if (fold?.folded)
    return (
      <>
        <AvatarRail
          pins={roster.pins.flatMap((b) => {
            const row = identity(b);
            return row ? [{ id: row.id, name: b.name, title: row.role.title }] : [];
          })}
          sections={organization.sections.map((section) => ({
            id: section.id,
            entries: sectionEntries(section, railPebbles, railGroups),
          }))}
          activeId={activeId}
          online={online}
          newItems={newItems}
          account={account}
          face={(id) => face(id)}
          groupFace={groupFace}
          onOpenPebble={openPebble}
          onOpenGroup={openGroup}
          onSearch={onSearch}
          onUnfold={fold.onUnfold}
        />
        {dialog}
      </>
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
        <RailHeader
          appTitle={appTitle}
          online={online}
          newItems={newItems}
          account={phone ? account : undefined}
          onSearch={phone ? undefined : onSearch}
          onClose={phone ? undefined : onClose}
          onFold={area === 'chat' ? fold?.onFold : undefined}
          area={projects ? { value: area, onChange: onArea } : undefined}
        />
        {signals.attention.above ? (
          <SidebarSignalJump
            kind="attention"
            direction="above"
            count={signals.attention.above}
            onClick={() => signals.jump('attention', 'above')}
          />
        ) : signals.unread.above ? (
          <SidebarSignalJump
            kind="unread"
            direction="above"
            count={signals.unread.above}
            onClick={() => signals.jump('unread', 'above')}
          />
        ) : null}
      </div>
      <div className="pc-rail-scroll rail-scroll" ref={scroll}>
        {area === 'tasks' ? (
          <TaskBoards catalog={catalog} selectedBoard={selectedBoard} onBoard={onBoard} />
        ) : (
          <LayoutGroup id={railId}>
            <nav aria-label="Pebbles">
              <PinnedPebbles
                roster={roster}
                organization={organization}
                presence={presence}
                selected={current}
                online={online}
                pendingPins={pendingPins}
                face={face}
                actions={(bot, children) => controls(bot, children)}
                onOpen={onOpen}
                onPin={onPin}
                onOrder={onOrder}
              />
              <OrganizationRail
                org={organization}
                onChange={onOrganization}
                pebbles={railPebbles}
                activeId={activeId ?? ''}
                phoneList={phone}
                face={face}
                onOpenPebble={openPebble}
                onDeleteGroup={
                  online && owner && client.supportsRoomDisband ? onDeleteGroup : undefined
                }
                onEditOrganization={setEditor}
                onPin={(id) => {
                  const b = byId(id),
                    row = b && identity(b);
                  if (b && row) onPin(row, !pinned(b));
                }}
                groups={railGroups}
                groupFace={groupFace}
                onOpenGroup={openGroup}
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
      <footer className={phone ? 'pc-rail-footer pc-rail-dock' : 'pc-rail-footer'} ref={footer}>
        {signals.attention.below ? (
          <SidebarSignalJump
            kind="attention"
            direction="below"
            count={signals.attention.below}
            onClick={() => signals.jump('attention', 'below')}
          />
        ) : signals.unread.below ? (
          <SidebarSignalJump
            kind="unread"
            direction="below"
            count={signals.unread.below}
            onClick={() => signals.jump('unread', 'below')}
          />
        ) : null}
        {phone ? (
          <SearchDock onSearch={onSearch} />
        ) : (
          <AccountFooter account={account} online={online} onOrgChart={onOrgChart} />
        )}
      </footer>
      {dialog}
    </>
  );
}
