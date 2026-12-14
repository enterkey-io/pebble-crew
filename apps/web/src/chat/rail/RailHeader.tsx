import { PanelLeftClose, Plus, Search, X } from 'lucide-react';
import type { ReactNode } from 'react';
import { Menu } from '../../ui/primitives';
import type { MenuItem } from '../../ui/primitives';
import { IconButton } from '../../components/ui/icon-button';
import { ToggleGroup, ToggleGroupItem } from '../../components/ui/toggle-group';

/**
 * The wordmark, the New menu and the Chat/Tasks switch. The desktop header also
 * holds Search; the phone header leads with the account button instead and
 * centers the wordmark, with Search docked at the bottom (DESIGN.md, Sidebar header).
 */
export function RailHeader({
  appTitle,
  online,
  newItems,
  account,
  onSearch,
  onClose,
  onFold,
  area,
}: {
  appTitle: string;
  online: boolean;
  newItems: MenuItem[];
  account?: ReactNode;
  onSearch?: (() => void) | undefined;
  onClose?: (() => void) | undefined;
  /** Folds the desktop sidebar into the avatar rail. */
  onFold?: (() => void) | undefined;
  area?: { value: 'chat' | 'tasks'; onChange: (area: 'chat' | 'tasks') => void } | undefined;
}) {
  return (
    <>
      <div className="pc-rail-header rail-toolbar" data-layout={account ? 'phone' : 'desktop'}>
        {account}
        {onFold && (
          <IconButton
            className="pc-rail-fold"
            label="Collapse sidebar"
            icon={PanelLeftClose}
            onClick={onFold}
          />
        )}
        <span className="pc-wordmark" title={appTitle}>
          {appTitle}
        </span>
        {onSearch && (
          <IconButton
            variant="glass"
            className="size-9"
            label="Search Pebble Crew"
            icon={Search}
            onClick={onSearch}
          />
        )}
        <Menu label="New" placement="toolbar" disabled={!online} items={newItems} glass>
          <Plus />
        </Menu>
        {onClose && (
          <IconButton
            className="pc-nav-close"
            label="Close navigation"
            icon={X}
            onClick={onClose}
          />
        )}
      </div>
      {area && <AreaSwitch area={area.value} onArea={area.onChange} />}
    </>
  );
}

export function AreaSwitch({
  area,
  onArea,
}: {
  area: 'chat' | 'tasks';
  onArea: (area: 'chat' | 'tasks') => void;
}) {
  return (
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
  );
}
