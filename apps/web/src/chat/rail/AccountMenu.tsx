import { Eye, EyeOff, LogOut, Network, Settings2 } from 'lucide-react';
import { Menu } from '../../ui/primitives';
import { PersonalAvatar } from '../../OwnerPhoto';

/** The owner's photo with the Hermes connection badge; opens account actions. */
export function AccountMenu({
  online,
  owner,
  showHidden,
  onShowHidden,
  onOrgChart,
  onSettings,
  onLogout,
}: {
  online: boolean;
  owner: boolean;
  showHidden: boolean;
  onShowHidden: (show: boolean) => void;
  onOrgChart: () => void;
  onSettings: () => void;
  onLogout: () => void;
}) {
  return (
    <Menu
      label="Your account"
      placement="account"
      items={[
        { label: 'Org chart', icon: Network, action: onOrgChart },
        { label: 'Settings', icon: Settings2, action: onSettings },
        {
          label: showHidden ? 'Hide hidden pebbles' : 'Show hidden pebbles',
          icon: showHidden ? Eye : EyeOff,
          action: () => onShowHidden(!showHidden),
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
}
