import type { ReactNode } from 'react';
import { Network } from 'lucide-react';
import { IconButton } from '../../components/ui/icon-button';
import { useOwnerName } from '../../OwnerPhoto';

/**
 * The desktop sidebar footer: the account button, the owner's name over the
 * connection status, and an Org chart shortcut (DESIGN.md, Sidebar footer).
 */
export function AccountFooter({
  account,
  online,
  onOrgChart,
}: {
  account: ReactNode;
  online: boolean;
  onOrgChart: () => void;
}) {
  const name = useOwnerName();
  return (
    <div className="pc-account-footer">
      {account}
      <span className="pc-account-identity">
        <strong>{name ?? 'You'}</strong>
        <span>{online ? 'Hermes connected' : 'Reconnecting…'}</span>
      </span>
      <IconButton
        variant="glass"
        className="size-9"
        label="Org chart"
        icon={Network}
        onClick={onOrgChart}
      />
    </div>
  );
}
