import { Plus, Search, X } from 'lucide-react';
import { Menu } from '../../ui/primitives';
import type { MenuItem } from '../../ui/primitives';
import { IconButton } from '../../components/ui/icon-button';
import { ToggleGroup, ToggleGroupItem } from '../../components/ui/toggle-group';

/** The wordmark, Search, the New menu and the Chat/Tasks switch. */
export function RailHeader({
  appTitle,
  online,
  newItems,
  onSearch,
  onClose,
  area,
}: {
  appTitle: string;
  online: boolean;
  newItems: MenuItem[];
  onSearch: () => void;
  onClose?: (() => void) | undefined;
  area?: { value: 'chat' | 'tasks'; onChange: (area: 'chat' | 'tasks') => void } | undefined;
}) {
  return (
    <>
      <div className="pc-rail-header rail-toolbar">
        <span className="pc-wordmark" title={appTitle}>
          {appTitle}
        </span>
        <IconButton label="Search Pebble Crew" icon={Search} onClick={onSearch} />
        <Menu label="New" placement="toolbar" disabled={!online} items={newItems}>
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
