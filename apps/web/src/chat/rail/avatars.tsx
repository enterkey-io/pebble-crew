import { Users } from 'lucide-react';
import { CrewFaces } from '../../ui/CrewFaces';
import { AgentAvatar } from '../../AgentAvatar';
import type { WorkspaceSnapshot as WorkspaceState, SessionClient } from '@hermes-client/protocol';
import type { Activity } from '../../avatar-lab/engine';
import type { PebblePresence } from '../../ui/avatar-status';
import type { Row } from '../../conversation';

export type ChatBot = {
  profile: string;
  name: string;
  description: string;
  canonical: boolean;
  id?: string;
  preview?: string;
  hidden?: boolean;
  /** Its profile exists, but its setup still has to be finished. */
  unfinished?: boolean;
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
  unreadBadge = true,
}: {
  room: Row;
  workspace?: WorkspaceState | undefined;
  client: SessionClient;
  active?: boolean;
  state?: Activity | undefined;
  unreadBadge?: boolean;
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
            unread={unreadBadge && animated && room.unread === true}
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
