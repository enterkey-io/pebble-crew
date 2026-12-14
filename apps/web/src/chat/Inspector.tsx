import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { motion } from 'motion/react';
import {
  AtSign,
  CalendarClock,
  ChevronLeft,
  GitFork,
  Library,
  Monitor,
  Mic,
  Network,
  RefreshCw,
  Sparkles,
  Star,
  X,
} from 'lucide-react';
import { IconButton } from '../components/ui/icon-button';
import { Button } from '../components/ui/button';
import { LoadingBar } from '../components/ui/loading-bar';
import { GroupedList, GroupedRow } from '../ui/GroupedList';
import { RoleLabel } from '../ui/RoleLabel';
import { Menu } from '../ui/primitives';
import { PHONE_QUERY, useMedia, useTransitions } from '../ui/motion';
import { ShareLinkButton } from '../ui/ShareLinkButton';
import { pebbleChatUrl } from '../ui/share-link';
import { RoutineList } from './RoutineList';
import { FilesPanel } from './FilesPanel';
import { ComputerPanel } from './ComputerPanel';
import type { ChatBot } from './rail/avatars';
import { PebbleAvatar, CrewAvatar } from './rail/avatars';
import type { WorkspaceSnapshot as WorkspaceState } from '@hermes-client/protocol';
import type { SessionClient } from '@hermes-client/protocol';
import type { Row } from '../conversation';
import type { PebblePresence } from '../ui/avatar-status';
import type { EditTab } from '../PebbleEditor';
export type { EditTab };

type Page = 'root' | 'library' | 'routines' | 'computer';
const titles: Record<Exclude<Page, 'root'>, string> = {
  library: 'Library',
  routines: 'Routines',
  computer: 'Computer',
};

const routineOn = (r: Row) => r.enabled !== false && r.paused !== true && r.state !== 'paused';

/**
 * Pebble details (DESIGN.md, Pebble details): the identity, an Edit pill, then
 * grouped rows that push Library, Routines and Computer pages or open the
 * editor on the matching tab. The phone sheet and the desktop panel share it.
 */
export function Inspector({
  active = true,
  presence,
  bot,
  room,
  workspace,
  client,
  routines,
  children,
  pending,
  onToggle,
  onEdit,
  onClose,
  onOrgChart,
  onReload,
  sessionId,
  filesVersion,
  target,
}: {
  active?: boolean;
  presence?: PebblePresence | undefined;
  bot?: ChatBot | undefined;
  room?: Row | undefined;
  workspace?: WorkspaceState | undefined;
  client: SessionClient;
  routines: Row[];
  children?: ReactNode;
  pending: string;
  onToggle: (r: Row) => void;
  onEdit: (tab: EditTab) => void;
  onClose: () => void;
  onOrgChart: () => void;
  /** Reloads this chat's messages from Hermes, a recovery step kept off the header. */
  onReload?: (() => void) | undefined;
  sessionId?: string | undefined;
  filesVersion: number;
  target?: { tab: 'files' | 'routines'; id: string } | undefined;
}) {
  const [page, setPage] = useState<Page>('root'),
    [computer, setComputer] = useState(false);
  const transitions = useTransitions();
  const phone = useMedia(PHONE_QUERY);
  const pageNode = useRef<HTMLDivElement>(null);
  // The page a person just left by Back or a row; focus follows them across.
  const leaving = useRef<Page | null>(null);
  const openPage = (next: Page) => {
    leaving.current = page;
    setPage(next);
  };
  useLayoutEffect(() => {
    const from = leaving.current;
    leaving.current = null;
    if (!from || from === page) return;
    const destination =
      page === 'root'
        ? pageNode.current?.querySelector<HTMLElement>(`[data-row-id="${from}"]`)
        : pageNode.current?.querySelector<HTMLElement>('[data-details-back]');
    destination?.focus();
  }, [page]);
  useEffect(() => {
    setComputer(false);
    setPage('root');
  }, [client, bot?.profile]);
  useEffect(() => {
    if (!active) return;
    let live = true;
    if (client.supportsComputer && bot)
      void client
        .invoke('computer.status', { profile: bot.profile })
        .then((v) => {
          if (live) setComputer((v as { supported?: boolean }).supported === true);
        })
        .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [client, bot?.profile, active]);
  // A search result opens its page directly.
  useEffect(() => {
    if (target) setPage(target.tab === 'files' ? 'library' : 'routines');
  }, [target, bot?.profile]);
  useEffect(() => {
    if (target?.tab === 'routines' && page === 'routines')
      document
        .querySelector<HTMLElement>(`[data-routine-id="${CSS.escape(target.id)}"]`)
        ?.scrollIntoView({
          block: 'center',
          behavior: transitions.reduced ? 'instant' : 'smooth',
        });
  }, [target, page, routines, transitions.reduced]);
  const identity = workspace?.bots.find((b) => b.profile === bot?.profile);
  const main = !!identity && workspace?.orchestrator === identity.profile;
  const manager = identity?.manager
    ? workspace?.bots.find((b) => b.profile === identity.manager)
    : undefined;
  const on = routines.filter(routineOn).length;
  const pageContent = (current: Exclude<Page, 'root'>) =>
    !bot ? null : current === 'computer' ? (
      <ComputerPanel client={client} profile={bot.profile} name={bot.name} />
    ) : current === 'library' ? (
      client.supportsAttachments || client.supportsGeneratedMedia ? (
        sessionId ? (
          <FilesPanel
            active={active}
            key={sessionId}
            client={client}
            sessionId={sessionId}
            version={filesVersion}
            focusId={target?.tab === 'files' ? target.id : undefined}
          />
        ) : (
          <LoadingBar active label="Loading Library" />
        )
      ) : (
        <p className="empty-note">Library isn’t available on this connection.</p>
      )
    ) : (
      <RoutineList
        key={bot.profile}
        routines={routines}
        focusId={target?.tab === 'routines' ? target.id : undefined}
        pending={!!pending}
        onToggle={onToggle}
      />
    );
  return (
    <motion.div
      key={page}
      ref={pageNode}
      className="pc-details-page"
      initial={page === 'root' ? false : { opacity: 0, x: 24 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ x: transitions.spring('smooth'), opacity: transitions.fade('overlay') }}
    >
      {page !== 'root' ? (
        <>
          <header className="pc-details-bar">
            <IconButton
              variant="glass"
              size="icon-float"
              label="Back to details"
              icon={ChevronLeft}
              glyphSize="navigation"
              data-details-back=""
              onClick={() => openPage('root')}
            />
            <h2 className="pc-details-page-title">{titles[page]}</h2>
            <IconButton
              variant="glass"
              size="icon-float"
              className="details-close"
              label="Close details"
              icon={X}
              glyphSize="navigation"
              onClick={onClose}
            />
          </header>
          <div className="inspector-body">{pageContent(page)}</div>
        </>
      ) : (
        <>
          <header className="pc-details-bar">
            {/* On a phone details are a page, so this goes back to the chat. */}
            <IconButton
              variant="glass"
              size="icon-float"
              className="details-close"
              label="Close details"
              icon={phone ? ChevronLeft : X}
              glyphSize="navigation"
              // A phone page focuses this first; a tooltip would also swallow Escape.
              tooltip={!phone}
              onClick={onClose}
            />
            {identity && (
              <span className="pc-details-bar-end">
                <ShareLinkButton
                  label={`Share ${identity.name}`}
                  title={identity.name}
                  url={pebbleChatUrl(identity.profile)}
                />
                <Menu
                  label={`More for ${identity.name}`}
                  placement="toolbar"
                  glass
                  className="pc-details-more"
                  items={[
                    ...(identity.enrolled && !main
                      ? [{ label: 'Make Main Pebble', icon: Star, action: () => onEdit('role') }]
                      : []),
                    {
                      label: 'Copy handle',
                      icon: AtSign,
                      action: () => void navigator.clipboard.writeText(`@${identity.handle}`),
                    },
                    { label: 'Open Org chart', icon: Network, action: onOrgChart },
                    ...(onReload
                      ? [{ label: 'Reload messages', icon: RefreshCw, action: onReload }]
                      : []),
                  ]}
                />
              </span>
            )}
          </header>
          <div className="pc-details-identity identity-summary">
            {bot ? (
              <PebbleAvatar
                bot={bot}
                workspace={workspace}
                client={client}
                presence={presence}
                large
              />
            ) : room ? (
              <CrewAvatar room={room} workspace={workspace} client={client} />
            ) : null}
            <h2 className="pc-list-name">
              <strong>{bot?.name ?? String(room?.name ?? 'Details')}</strong>{' '}
              {identity?.role.title && <RoleLabel>{identity.role.title}</RoleLabel>}
            </h2>
            {identity && (
              <span className="handle">
                {main ? 'Main Pebble · ' : ''}@{identity.handle}
              </span>
            )}
            {identity && (
              <Button
                variant="secondary"
                className="pc-details-edit rounded-full px-6"
                aria-label={`Edit ${identity.name}`}
                onClick={() => onEdit('identity')}
              >
                Edit
              </Button>
            )}
          </div>
          <div className="inspector-body">
            {children}
            {bot && (
              <>
                <GroupedList>
                  <GroupedRow
                    icon={Library}
                    title="Library"
                    rowId="library"
                    onClick={() => openPage('library')}
                  />
                  {computer && (
                    <GroupedRow
                      icon={Monitor}
                      title="Computer"
                      rowId="computer"
                      onClick={() => openPage('computer')}
                    />
                  )}
                </GroupedList>
                <GroupedList label="Configure pebble">
                  <GroupedRow
                    icon={CalendarClock}
                    title="Routines"
                    value={routines.length ? `${on} on` : 'None'}
                    rowId="routines"
                    onClick={() => openPage('routines')}
                  />
                  {identity && (
                    <>
                      <GroupedRow
                        icon={Sparkles}
                        title="Tools & skills"
                        onClick={() => onEdit('tools')}
                      />
                      {client.supportsLiveVoice && (
                        <GroupedRow icon={Mic} title="Voice" onClick={() => onEdit('voice')} />
                      )}
                      <GroupedRow
                        icon={GitFork}
                        title="Role & reporting"
                        value={main || !manager ? 'Reports to you' : `Reports to ${manager.name}`}
                        onClick={() => onEdit('role')}
                      />
                    </>
                  )}
                </GroupedList>
              </>
            )}
            {identity?.role.description && (
              <section className="role-description">
                <h3>About</h3>
                <p>{identity.role.description}</p>
              </section>
            )}
            {room && Array.isArray(room.members) && (
              <GroupedList label="Members">
                {room.members.map((member, i) => {
                  const m =
                    typeof member === 'string'
                      ? member
                      : String(member.profile ?? member.profile_name ?? member.member_id ?? '');
                  const b = workspace?.bots.find(
                    (b) => b.profile === m || (m === 'hermes' && b.profile === 'default'),
                  );
                  return <GroupedRow key={i} title={b?.name ?? m} value={b?.role.title} />;
                })}
              </GroupedList>
            )}
          </div>
        </>
      )}
    </motion.div>
  );
}
