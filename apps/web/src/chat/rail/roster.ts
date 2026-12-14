import type { WorkspaceSnapshot as WorkspaceState } from '@hermes-client/protocol';
import type { ChatBot } from './avatars';

/** Who the sidebar shows, and which of them are pinned, in the owner's pin order. */
export function railRoster({
  bots,
  workspace,
  pinOrder,
  showHidden,
}: {
  bots: ChatBot[];
  workspace?: WorkspaceState | undefined;
  pinOrder: string[];
  showHidden: boolean;
}) {
  const identity = (bot: ChatBot) => workspace?.bots.find((b) => b.profile === bot.profile);
  const pinned = (bot: ChatBot) => {
    const b = identity(bot);
    return !!b?.pinned || (!b?.pin_configured && workspace?.orchestrator === bot.profile);
  };
  const all =
    showHidden && workspace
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
  return { identity, pinned, all, pins, byId };
}
export type RailRoster = ReturnType<typeof railRoster>;
