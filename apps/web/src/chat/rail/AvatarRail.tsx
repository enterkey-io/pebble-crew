import { Fragment } from 'react';
import type { ReactNode } from 'react';
import type { Face } from '../../ui/face';
import { PanelLeftOpen, Plus, Search } from 'lucide-react';
import { IconButton } from '../../components/ui/icon-button';
import { Tooltip, TooltipContent, TooltipTrigger } from '../../components/ui/tooltip';
import { Menu } from '../../ui/primitives';
import type { MenuItem } from '../../ui/primitives';
import type { RailEntry } from '../../ui/rail-entries';

export type AvatarRailPin = { id: string; name: string; title: string };
export type AvatarRailSection = { id: string; entries: RailEntry[] };

/**
 * The sidebar folded to one column of avatars (DESIGN.md, Narrow avatar rail):
 * pins, then each section's chats between thin dividers, with expand, search,
 * New and the account at the bottom. Every chat stays one click away.
 */
export function AvatarRail({
  pins,
  sections,
  activeId,
  online,
  newItems,
  account,
  face,
  groupFace,
  onOpenPebble,
  onOpenGroup,
  onSearch,
  onUnfold,
}: {
  pins: AvatarRailPin[];
  sections: AvatarRailSection[];
  activeId: string | undefined;
  online: boolean;
  newItems: MenuItem[];
  account: ReactNode;
  face: Face;
  groupFace: (id: string, readKey: string) => ReactNode;
  onOpenPebble: (id: string) => void;
  onOpenGroup: (id: string, readKey: string) => void;
  onSearch: () => void;
  onUnfold: () => void;
}) {
  const groups = [
    pins.map((pin) => (
      <RailAvatar
        key={pin.id}
        label={pin.title ? `${pin.name} · ${pin.title}` : pin.name}
        selected={activeId === pin.id}
        onClick={() => onOpenPebble(pin.id)}
      >
        {face(pin.id)}
      </RailAvatar>
    )),
    ...sections.map((section) =>
      section.entries.map((entry) =>
        entry.kind === 'pebble' ? (
          <RailAvatar
            key={entry.item.placementId}
            label={
              entry.pebble.title
                ? `${entry.pebble.name} · ${entry.pebble.title}`
                : entry.pebble.name
            }
            selected={activeId === entry.pebble.id}
            onClick={() => onOpenPebble(entry.pebble.id)}
          >
            {face(entry.pebble.id)}
          </RailAvatar>
        ) : (
          <RailAvatar
            key={entry.item.placementId}
            label={entry.group?.name ?? 'Group chat'}
            disabled={!entry.group}
            onClick={() => onOpenGroup(entry.item.id, entry.item.readKey)}
          >
            {groupFace(entry.item.id, entry.item.readKey)}
          </RailAvatar>
        ),
      ),
    ),
  ].filter((group) => group.length);
  return (
    <div className="pc-avatar-rail">
      <nav className="pc-avatar-rail-list rail-scroll" aria-label="Pebbles">
        {groups.map((group, index) => (
          <Fragment key={index}>
            {index > 0 && <hr className="pc-avatar-rail-divider" />}
            {group}
          </Fragment>
        ))}
      </nav>
      <div className="pc-avatar-rail-actions">
        <IconButton
          label="Expand sidebar"
          icon={PanelLeftOpen}
          glyphSize="navigation"
          onClick={onUnfold}
        />
        <IconButton
          label="Search Pebble Crew"
          icon={Search}
          glyphSize="navigation"
          onClick={onSearch}
        />
        <Menu label="New" placement="toolbar" disabled={!online} items={newItems}>
          <Plus />
        </Menu>
        {account}
      </div>
    </div>
  );
}

function RailAvatar({
  label,
  selected = false,
  disabled = false,
  onClick,
  children,
}: {
  label: string;
  selected?: boolean;
  disabled?: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          className="pc-avatar-rail-item"
          aria-label={`Open ${label}`}
          aria-current={selected || undefined}
          data-selected={selected || undefined}
          disabled={disabled}
          onClick={onClick}
        >
          {children}
        </button>
      </TooltipTrigger>
      <TooltipContent side="right">{label}</TooltipContent>
    </Tooltip>
  );
}
