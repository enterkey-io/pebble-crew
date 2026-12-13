import { ClientError } from '@hermes-client/core';
import type { SessionClient } from './session-client';
import { record } from './json';
import { decodeStreamPosition } from './stream-position';
import type { StreamPosition } from './stream-position';

export type CommandSuggestion = { text: string; label: string; description: string };
export type MessageReaction = {
  emoji: string;
  author: 'user' | 'agent';
  actor?: string;
  name?: string;
};
export type ConversationMessage = {
  role: 'user' | 'assistant' | 'tool';
  text: string;
  id?: string | undefined;
  /** Position comparable with the conversation's read cursor (native row id, room seq). */
  position?: number | undefined;
  messageUid?: string;
  renderKey?: string | undefined;
  author?: string | undefined;
  timestamp?: string | number | undefined;
  files?: { id: string; name: string; size: number }[];
  toolName?: string;
  toolCallId?: string | undefined;
  context?: string;
  commentary?: string[];
  reactions?: MessageReaction[];
};
export function isConversationMessage(row: ConversationMessage): boolean {
  return row.role !== 'tool' && Boolean(row.text.trim() || row.files?.length);
}
export type HistoryCoverage = {
  readonly count: number;
  readonly maxRow: number;
  readonly rowIds?: readonly number[];
};
export type VoiceCallRecord = {
  readonly id: string;
  readonly endedAt: number;
  readonly kind?: 'video';
};

export function decodeVoiceCall(value: unknown): VoiceCallRecord | undefined {
  const call = optionalRecord(value);
  return call &&
    typeof call.id === 'string' &&
    /^[a-f0-9]{64}$/.test(call.id) &&
    typeof call.ended_at === 'number' &&
    Number.isFinite(call.ended_at) &&
    call.ended_at > 0 &&
    call.ended_at < 8.64e12
    ? {
        id: call.id,
        endedAt: call.ended_at * 1000,
        ...(call.kind === 'video' ? { kind: 'video' as const } : {}),
      }
    : undefined;
}

export type ConversationHistory = {
  readonly messages: ConversationMessage[];
  readonly coverage: HistoryCoverage;
  readonly voiceCalls?: readonly VoiceCallRecord[];
  readonly page?: { readonly older: string | null };
};
function optionalRecord(value: unknown): Record<string, unknown> | undefined {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? record(value)
    : undefined;
}
function boundedText(value: unknown, limit = 1000000): string {
  if (typeof value !== 'string') return '';
  if (value.length > limit) throw new ClientError('RESPONSE_TOO_LARGE');
  return value;
}
function rows(value: unknown): unknown[] {
  if (!Array.isArray(value) || value.length > 10000) throw new ClientError('INVALID_RESPONSE');
  return value;
}
function identity(value: unknown): string | undefined {
  if (typeof value === 'number' && Number.isSafeInteger(value) && value > 0) return String(value);
  if (typeof value === 'string' && value.length > 0 && value.length <= 512) return value;
  return undefined;
}
function messageUid(value: unknown): string | undefined {
  return typeof value === 'string' && /^[a-f0-9]{32}$/.test(value) ? value : undefined;
}
export function conversationMessageKey(row: ConversationMessage): string | undefined {
  return row.messageUid ? `native-uid:${row.messageUid}` : row.id;
}
function timestamp(value: unknown): string | number | undefined {
  return typeof value === 'string'
    ? boundedText(value, 128)
    : typeof value === 'number' && Number.isFinite(value)
      ? value
      : undefined;
}
function finalReply(value: unknown): string {
  if (typeof value === 'string') {
    try {
      value = JSON.parse(boundedText(value));
    } catch {
      return '';
    }
  }
  if (!Array.isArray(value) || value.length > 10000) return '';
  const text: string[] = [];
  for (const item of value) {
    const message = optionalRecord(item);
    if (
      !message ||
      message.type !== 'message' ||
      message.role !== 'assistant' ||
      ['analysis', 'commentary'].includes(String(message.phase ?? '').toLowerCase()) ||
      !Array.isArray(message.content)
    )
      continue;
    for (const part of message.content) {
      const content = optionalRecord(part);
      if (
        content &&
        ['output_text', 'text'].includes(String(content.type)) &&
        typeof content.text === 'string'
      )
        text.push(boundedText(content.text));
    }
  }
  return boundedText(text.join(''));
}
export function decodeMessageReactions(value: unknown): MessageReaction[] {
  if (!Array.isArray(value)) return [];
  const authors = new Map<string, MessageReaction>();
  for (const item of value.slice(0, 100)) {
    const entry = optionalRecord(item);
    if (
      entry &&
      typeof entry.emoji === 'string' &&
      entry.emoji.length > 0 &&
      entry.emoji.length <= 64 &&
      (entry.author === 'user' || entry.author === 'agent')
    ) {
      const actor =
        typeof entry.actor === 'string' && entry.actor.length <= 128 ? entry.actor : undefined;
      const name =
        typeof entry.name === 'string' && entry.name.length <= 1000 ? entry.name : undefined;
      authors.set(entry.author + ':' + (actor ?? ''), {
        emoji: entry.emoji,
        author: entry.author,
        ...(actor ? { actor } : {}),
        ...(name ? { name } : {}),
      });
    }
  }
  return [...authors.values()];
}
export function decodeReactionReceipt(value: unknown): {
  id: string;
  reactions: MessageReaction[];
} {
  const data = record(value);
  if (
    typeof data.row_id !== 'number' ||
    !Number.isSafeInteger(data.row_id) ||
    data.row_id <= 0 ||
    !Array.isArray(data.reactions)
  )
    throw new ClientError('INVALID_RESPONSE');
  return { id: String(data.row_id), reactions: decodeMessageReactions(data.reactions) };
}

export type RoomReactionState = {
  key: string;
  revision: number;
  updates: { id: string; reactions: MessageReaction[] }[];
};
export function decodeRoomReactions(value: unknown): RoomReactionState {
  const data = record(value);
  if (
    typeof data.room_key !== 'string' ||
    !/^[a-f0-9]{64}$/.test(data.room_key) ||
    typeof data.reaction_revision !== 'number' ||
    !Number.isSafeInteger(data.reaction_revision) ||
    data.reaction_revision < 0 ||
    !Array.isArray(data.reaction_updates) ||
    data.reaction_updates.length > 1000
  )
    throw new ClientError('INVALID_RESPONSE');
  return {
    key: data.room_key,
    revision: data.reaction_revision,
    updates: data.reaction_updates.map((value) => {
      const update = record(value);
      if (
        typeof update.event_id !== 'string' ||
        !update.event_id ||
        update.event_id.length > 128 ||
        !Array.isArray(update.reactions)
      )
        throw new ClientError('INVALID_RESPONSE');
      return { id: update.event_id, reactions: decodeMessageReactions(update.reactions) };
    }),
  };
}
const ownerKinds = new Set(['', 'steer', 'skill_invocation']);
function ownerInput(data: Record<string, unknown>): boolean {
  return (
    data.display_kind == null ||
    (typeof data.display_kind === 'string' && ownerKinds.has(data.display_kind))
  );
}
const nativeActivities: Readonly<Record<string, { name: string; title: string }>> = {
  process_complete: { name: 'process', title: 'Background process finished' },
  async_delegation_complete: { name: 'delegate_task', title: 'Background task finished' },
  model_switch: { name: 'model', title: 'Model changed' },
  personality_switch: { name: 'settings', title: 'Personality changed' },
  auto_continue: { name: 'process', title: 'Resuming interrupted work' },
};

/** Hidden model analysis and arbitrary source records stop here. */
export function decodeNativeMessages(value: unknown): ConversationMessage[] {
  const messages: ConversationMessage[] = [];
  for (const item of rows(value)) {
    const data = optionalRecord(item);
    if (!data || (data.role !== 'user' && data.role !== 'assistant' && data.role !== 'tool'))
      continue;
    if (data.display_kind === 'hidden') continue;
    if (
      data.role === 'tool' &&
      (data.name === 'pebble_progress' || data.tool_name === 'pebble_progress')
    )
      continue;
    const metadata = optionalRecord(data.display_metadata);
    const uid = messageUid(data.message_uid);
    const stable = uid ? { messageUid: uid } : {};
    if (data.role === 'user' && !ownerInput(data)) {
      const activity =
        typeof data.display_kind === 'string' ? nativeActivities[data.display_kind] : undefined;
      if (activity)
        messages.push({
          role: 'tool',
          text: '',
          toolName: activity.name,
          ...stable,
          id: identity(data.row_id),
          timestamp: timestamp(data.timestamp),
          reactions: [],
          context:
            typeof metadata?.display_text === 'string' && metadata.display_text.trim()
              ? metadata.display_text.slice(0, 240)
              : activity.title,
        });
      continue;
    }
    messages.push({
      role: data.role,
      text:
        typeof data.text === 'string' && data.text.trim()
          ? boundedText(data.text)
          : data.role === 'assistant'
            ? finalReply(data.codex_message_items)
            : '',
      ...stable,
      id: identity(data.row_id),
      position:
        typeof data.row_id === 'number' && Number.isSafeInteger(data.row_id)
          ? data.row_id
          : undefined,
      timestamp: timestamp(data.timestamp),
      reactions: decodeMessageReactions(metadata?.reactions),
      ...(data.shared_files !== undefined
        ? {
            files: rows(data.shared_files).map((value) => {
              const file = record(value);
              if (
                typeof file.id !== 'string' ||
                !/^[A-Za-z0-9_-]{43}$/.test(file.id) ||
                typeof file.name !== 'string' ||
                !file.name ||
                file.name.length > 255 ||
                typeof file.size !== 'number' ||
                !Number.isSafeInteger(file.size) ||
                file.size < 0
              )
                throw new ClientError('INVALID_RESPONSE');
              return { id: file.id, name: file.name, size: file.size };
            }),
          }
        : {}),
      ...(data.role === 'tool'
        ? {
            toolName: boundedText(data.name ?? data.tool_name, 512) || 'Tool',
            toolCallId: identity(data.tool_call_id),
            context: typeof data.context === 'string' ? data.context.slice(0, 1000) : '',
          }
        : {}),
      ...(Array.isArray(data.display_commentary)
        ? {
            commentary: data.display_commentary
              .slice(0, 1000)
              .flatMap((value) => (typeof value === 'string' ? [boundedText(value)] : [])),
          }
        : {}),
    });
  }
  return messages;
}
export function decodeHistory(value: unknown): ConversationHistory {
  const data = record(value);
  const source = rows(data.messages);
  const page = data.history_page === undefined ? undefined : record(data.history_page);
  if (
    page &&
    page.older !== null &&
    (typeof page.older !== 'string' || !page.older || page.older.length > 1024)
  )
    throw new ClientError('INVALID_RESPONSE');
  let maxRow = 0;
  for (const item of source) {
    const row = optionalRecord(item);
    if (
      row &&
      typeof row.row_id === 'number' &&
      Number.isSafeInteger(row.row_id) &&
      row.row_id > maxRow
    )
      maxRow = row.row_id;
  }
  const coverage = page?.coverage === undefined ? undefined : record(page.coverage);
  if (
    coverage &&
    (typeof coverage.count !== 'number' ||
      !Number.isSafeInteger(coverage.count) ||
      coverage.count < source.length ||
      coverage.count > 10000 ||
      typeof coverage.max_row !== 'number' ||
      !Number.isSafeInteger(coverage.max_row) ||
      coverage.max_row < maxRow)
  )
    throw new ClientError('INVALID_RESPONSE');
  return {
    messages: decodeNativeMessages(source),
    ...(Array.isArray(data.voice_calls)
      ? {
          voiceCalls: data.voice_calls
            .slice(0, 1000)
            .flatMap((value) => decodeVoiceCall(value) ?? []),
        }
      : {}),
    coverage: {
      ...(coverage
        ? { count: Number(coverage.count), maxRow: Number(coverage.max_row) }
        : { count: source.length, maxRow }),
      ...(page
        ? {
            rowIds: source.flatMap((item) => {
              const row = optionalRecord(item);
              return row &&
                typeof row.row_id === 'number' &&
                Number.isSafeInteger(row.row_id) &&
                row.row_id > 0
                ? [row.row_id]
                : [];
            }),
          }
        : {}),
    },
    ...(page ? { page: { older: page.older === null ? null : String(page.older) } } : {}),
  };
}
export function decodeRoomMessages(value: unknown): ConversationMessage[] {
  const messages: ConversationMessage[] = [];
  for (const item of rows(value)) {
    const event = optionalRecord(item);
    if (!event || (event.kind !== 'message.user' && event.kind !== 'message.member')) continue;
    const payload = optionalRecord(event.payload);
    if (!payload || typeof payload.text !== 'string') continue;
    const actor = optionalRecord(event.actor);
    const author =
      typeof event.actor === 'string'
        ? event.actor
        : typeof actor?.profile === 'string'
          ? actor.profile
          : typeof actor?.id === 'string'
            ? actor.id
            : undefined;
    messages.push({
      role: event.kind === 'message.user' ? 'user' : 'assistant',
      text: boundedText(payload.text),
      id: identity(event.event_id ?? event.seq),
      position:
        typeof event.seq === 'number' && Number.isSafeInteger(event.seq) ? event.seq : undefined,
      author: author ? boundedText(author, 512) : undefined,
      timestamp: timestamp(event.created_at),
      reactions: decodeMessageReactions(payload.reactions),
    });
  }
  return messages;
}
export type ApprovalTarget =
  | { kind: 'chat'; sessionId: string; requestId: string }
  | {
      kind: 'room';
      roomId: string;
      memberId: string;
      taskId: string;
      executionGeneration: number;
      requestId: string;
    };
export type ApprovalChoice = 'once' | 'session' | 'always' | 'deny';
export type ConversationApproval = {
  readonly target: ApprovalTarget;
  readonly description: string;
  readonly choices?: readonly ApprovalChoice[];
};
export function decodeApprovals(
  value: unknown,
  scope: { kind: 'chat'; sessionId: string } | { kind: 'room'; roomId: string },
): ConversationApproval[] {
  return rows(value).map((item) => {
    const data = record(item);
    const requestId = identity(data.request_id);
    if (!requestId) throw new ClientError('INVALID_RESPONSE');
    const details = optionalRecord(data.approval);
    const description =
      boundedText(data.command ?? data.description ?? details?.command, 16000) ||
      'Hermes requested permission.';
    const offered = Array.isArray(data.choices)
      ? data.choices
      : Array.isArray(details?.choices)
        ? details.choices
        : ['once', 'deny'];
    const choices: ApprovalChoice[] = ['once', 'deny'];
    if (scope.kind === 'chat') {
      if (offered.includes('session')) choices.splice(1, 0, 'session');
      if (offered.includes('always')) choices.splice(choices.length - 1, 0, 'always');
      return {
        target: { kind: 'chat', sessionId: scope.sessionId, requestId },
        description,
        choices: choices.filter((choice) => offered.includes(choice)),
      };
    }
    const memberId = identity(data.member_id),
      taskId = identity(data.task_id);
    if (
      !memberId ||
      !taskId ||
      typeof data.execution_generation !== 'number' ||
      !Number.isSafeInteger(data.execution_generation) ||
      data.execution_generation < 0
    )
      throw new ClientError('INVALID_RESPONSE');
    return {
      target: {
        kind: 'room',
        roomId: scope.roomId,
        memberId,
        taskId,
        executionGeneration: data.execution_generation,
        requestId,
      },
      description,
      choices: ['once', 'deny'],
    };
  });
}
export class ConversationDomain {
  constructor(private readonly bridge: Pick<SessionClient, 'invoke'>) {}
  async send(edit: ChatSend) {
    const value = record(
      await this.bridge.invoke('chat.send', {
        session_id: edit.sessionId,
        text: edit.text,
        ...(edit.attachments
          ? { attachments: edit.attachments.ids, request_id: edit.attachments.requestId }
          : {}),
      }),
    );
    const disposition =
      value.status === 'redirected' || value.status === 'steered' || value.status === 'queued'
        ? value.status
        : value.status === 'streaming' || value.state === 'accepted'
          ? 'started'
          : 'uncertain';
    return {
      accepted: disposition !== 'uncertain',
      disposition,
      userRowId: identity(value.user_row_id),
      userMessageUid: messageUid(value.user_message_uid),
    };
  }
  async sendRoom(edit: { roomId: string; eventId: string; text: string }): Promise<string> {
    const data = record(
      await this.bridge.invoke('room.send', {
        room_id: edit.roomId,
        event_id: edit.eventId,
        text: edit.text,
      }),
    );
    const event = record(data.event);
    if (
      data.accepted !== true ||
      data.client_event_id !== edit.eventId ||
      event.room_id !== edit.roomId ||
      event.kind !== 'message.user' ||
      typeof event.event_id !== 'string' ||
      !/^[A-Za-z0-9_.:-]{1,128}$/.test(event.event_id)
    )
      throw new ClientError('INVALID_RESPONSE');
    return event.event_id;
  }
  stop(target: ConversationTarget) {
    return this.bridge.invoke(
      target.kind === 'chat' ? 'chat.stop' : 'room.stop',
      target.kind === 'chat' ? { session_id: target.sessionId } : { room_id: target.roomId },
    );
  }
  async mediaPage(sessionId: string, cursor: string | null = null) {
    const data = record(await this.bridge.invoke('media.list', { session_id: sessionId, cursor }));
    if (
      !Array.isArray(data.files) ||
      data.files.length > 1600 ||
      (data.next !== null && (typeof data.next !== 'string' || data.next.length > 1000))
    )
      throw new ClientError('INVALID_RESPONSE');
    const files = data.files.map((value) => {
      const file = record(value);
      if (
        typeof file.row_id !== 'number' ||
        !Number.isSafeInteger(file.row_id) ||
        file.row_id <= 0 ||
        typeof file.reference !== 'string' ||
        !/^[a-f0-9]{64}$/.test(file.reference) ||
        typeof file.name !== 'string' ||
        !file.name ||
        file.name.length > 180 ||
        file.name.includes('/') ||
        file.name.includes('\\') ||
        [...file.name].some((char) => char.charCodeAt(0) < 32) ||
        typeof file.size !== 'number' ||
        !Number.isSafeInteger(file.size) ||
        file.size <= 0 ||
        file.size > 10 * 1024 * 1024
      )
        throw new ClientError('INVALID_RESPONSE');
      return { rowId: file.row_id, reference: file.reference, name: file.name, size: file.size };
    });
    return { files, next: data.next };
  }
  async files(sessionId: string): Promise<SharedConversationFile[]> {
    return decodeSharedFiles(await this.bridge.invoke('files.list', { session_id: sessionId }));
  }
  async commands(
    sessionId: string,
    text: string,
  ): Promise<{ items: CommandSuggestion[]; replaceFrom: number }> {
    const data = record(await this.bridge.invoke('chat.commands', { session_id: sessionId, text }));
    if (
      !Array.isArray(data.items) ||
      !Number.isSafeInteger(data.replace_from) ||
      typeof data.replace_from !== 'number' ||
      data.replace_from < 0 ||
      data.replace_from > text.length ||
      data.items.length > 100
    )
      throw new ClientError('INVALID_RESPONSE');
    const items = data.items.map((raw) => {
      const item = record(raw);
      if (
        typeof item.text !== 'string' ||
        typeof item.label !== 'string' ||
        typeof item.description !== 'string' ||
        item.text.length > 250 ||
        item.label.length > 250 ||
        item.description.length > 300
      )
        throw new ClientError('INVALID_RESPONSE');
      return { text: item.text, label: item.label, description: item.description };
    });
    return { items, replaceFrom: data.replace_from };
  }
  async command(sessionId: string, text: string): Promise<string> {
    const data = record(await this.bridge.invoke('chat.command', { session_id: sessionId, text }));
    if (typeof data.output !== 'string' || data.output.length > 64000)
      throw new ClientError('INVALID_RESPONSE');
    return data.output;
  }
  async snapshot(
    sessionId: string,
    retained: readonly ConversationMessage[] = [],
  ): Promise<BotConversation> {
    const snapshot = decodeBotConversation(
      await this.bridge.invoke('chat.snapshot', { session_id: sessionId }),
    );
    return { ...snapshot, history: await this.cover(snapshot.history, retained, sessionId) };
  }
  async bind(profile: string): Promise<BotConversation> {
    return decodeBotConversation(await this.bridge.invoke('bot.open', { profile }));
  }
  async open(
    profile: string,
    retained: readonly ConversationMessage[] = [],
  ): Promise<BotConversation> {
    const snapshot = await this.bind(profile);
    return {
      ...snapshot,
      history: retained.length
        ? await this.cover(snapshot.history, retained, snapshot.sessionId)
        : await this.withRecentConversation(snapshot.history, snapshot.sessionId),
    };
  }
  private async withRecentConversation(
    recent: ConversationHistory,
    sessionId: string,
  ): Promise<ConversationHistory> {
    let history = recent;
    const visited = new Set<string>();
    // An activity burst can occupy an entire native page. Fill a small,
    // contiguous window while keeping deeper history available on demand.
    while (
      history.page?.older &&
      !history.messages.some(isConversationMessage) &&
      visited.size < 3
    ) {
      const cursor = history.page.older;
      if (visited.has(cursor)) break;
      visited.add(cursor);
      const earlier = await this.older(sessionId, cursor).catch(() => undefined);
      if (!earlier?.page || (earlier.page.older && visited.has(earlier.page.older))) break;
      const known = new Set(history.messages.map(conversationMessageKey));
      history = {
        page: earlier.page,
        messages: [
          ...earlier.messages.filter((row) => {
            const key = conversationMessageKey(row);
            return !key || !known.has(key);
          }),
          ...history.messages,
        ],
        voiceCalls: [...(earlier.voiceCalls ?? []), ...(history.voiceCalls ?? [])],
        coverage: {
          count: earlier.coverage.count + history.coverage.count,
          maxRow: Math.max(earlier.coverage.maxRow, history.coverage.maxRow),
          rowIds: [...(earlier.coverage.rowIds ?? []), ...(history.coverage.rowIds ?? [])],
        },
      };
    }
    return history;
  }
  async createGroup(id: string, name: string, profiles: string[]) {
    const data = record(await this.bridge.invoke('room.create', { room_id: id, name, profiles }));
    if (data.state !== 'ready') throw new ClientError('RPC_FAILED');
    const room = record(data.room);
    const members = rows(room.members).map((member) => record(member).profile);
    if (
      room.room_id !== id ||
      typeof room.read_key !== 'string' ||
      !room.read_key.startsWith(`room:${id}:`) ||
      members.length !== profiles.length ||
      !profiles.every((profile) => members.includes(profile))
    )
      throw new ClientError('INVALID_RESPONSE');
    return room;
  }
  async disbandGroup(roomId: string): Promise<void> {
    const receipt = record(await this.bridge.invoke('room.disband', { room_id: roomId }));
    if (receipt.deleted !== roomId) throw new ClientError('INVALID_RESPONSE');
  }
  async history(
    sessionId: string,
    retained: readonly ConversationMessage[] = [],
  ): Promise<ConversationHistory> {
    return this.cover(
      decodeHistory(await this.bridge.invoke('chat.history', { session_id: sessionId })),
      retained,
      sessionId,
    );
  }
  async older(sessionId: string, before: string): Promise<ConversationHistory> {
    return decodeHistory(
      await this.bridge.invoke('chat.history', { session_id: sessionId, before }),
    );
  }
  async olderConversation(sessionId: string, before: string): Promise<ConversationHistory> {
    return this.withRecentConversation(await this.older(sessionId, before), sessionId);
  }
  private async cover(
    recent: ConversationHistory,
    retained: readonly ConversationMessage[],
    sessionId: string,
  ): Promise<ConversationHistory> {
    // A fresh open transfers one page. Recovery fills only a missed gap, then
    // keeps previously loaded rows/identities instead of replacing the window.
    if (!recent.page || !retained.length) return recent;
    const known = new Set(retained.map(conversationMessageKey).filter(Boolean));
    let messages = recent.messages;
    const voiceCalls = [...(recent.voiceCalls ?? [])];
    let older = recent.page.older;
    const visited = new Set<string>();
    while (older && !messages.some((row) => known.has(conversationMessageKey(row)))) {
      if (visited.has(older)) throw new ClientError('INVALID_RESPONSE');
      visited.add(older);
      const page = await this.older(sessionId, older);
      messages = [...page.messages, ...messages];
      voiceCalls.push(...(page.voiceCalls ?? []));
      older = page.page?.older ?? null;
    }
    // A rewritten row may be present in the retained prefix under its retired
    // row number. Keep the authoritative copy and its current reaction address.
    const current = new Set(messages.map(conversationMessageKey).filter(Boolean));
    const boundary = retained.findIndex((row) => current.has(conversationMessageKey(row)));
    const prefix = boundary < 0 ? [] : retained.slice(0, boundary);
    const ids = new Set<string>();
    return {
      ...recent,
      ...(voiceCalls.length ? { voiceCalls } : {}),
      messages: [...prefix, ...messages]
        .reverse()
        .filter((row) => {
          const key = conversationMessageKey(row);
          return !key || (!ids.has(key) && !!ids.add(key));
        })
        .reverse(),
    };
  }
  async message(sessionId: string, id: string): Promise<ConversationMessage | undefined> {
    let page = await this.history(sessionId);
    const visited = new Set<string>();
    for (;;) {
      const row = page.messages.find((row) => row.id === id);
      if (row || !page.page?.older) return row;
      if (visited.has(page.page.older)) throw new ClientError('INVALID_RESPONSE');
      visited.add(page.page.older);
      page = await this.older(sessionId, page.page.older);
    }
  }
  async approvals(sessionId: string): Promise<ConversationApproval[]> {
    return decodeApprovals(
      record(await this.bridge.invoke('chat.approvals', { session_id: sessionId })).approvals,
      { kind: 'chat', sessionId },
    );
  }
  async react(sessionId: string, rowId: number, emoji: string | null) {
    if (!Number.isSafeInteger(rowId) || rowId <= 0) throw new ClientError('INVALID_RESPONSE');
    return decodeReactionReceipt(
      await this.bridge.invoke('chat.react', { session_id: sessionId, row_id: rowId, emoji }),
    );
  }
  async reactRoom(roomId: string, eventId: string, emoji: string | null) {
    const data = record(
      await this.bridge.invoke('room.react', { room_id: roomId, event_id: eventId, emoji }),
    );
    if (data.event_id !== eventId || !Array.isArray(data.reactions))
      throw new ClientError('INVALID_RESPONSE');
    const state = decodeRoomReactions({
      room_key: data.room_key,
      reaction_revision: data.revision,
      reaction_updates: [data],
    });
    return { id: eventId, reactions: decodeMessageReactions(data.reactions), state };
  }
  async decide(target: ApprovalTarget, choice: ApprovalChoice) {
    const result = record(
      await (target.kind === 'chat'
        ? this.bridge.invoke('chat.approve', {
            session_id: target.sessionId,
            request_id: target.requestId,
            choice,
          })
        : this.bridge.invoke('room.approve', {
            room_id: target.roomId,
            member_id: target.memberId,
            task_id: target.taskId,
            execution_generation: target.executionGeneration,
            request_id: target.requestId,
            choice,
          })),
    );
    const resolved =
      target.kind === 'room' ? optionalRecord(result.result)?.resolved : result.resolved;
    if (resolved === 0) return 'expired';
    if (resolved === 1 || (target.kind === 'room' && result.approved === true)) return 'resolved';
    throw new ClientError('INVALID_RESPONSE');
  }
}

export type LiveCorrection = {
  readonly text: string;
  readonly offset: number | undefined;
  readonly rowId: string | undefined;
};
export type BotConversation = {
  readonly sessionId: string;
  readonly history: ConversationHistory;
  readonly running: boolean;
  readonly inflight: string;
  readonly corrections: readonly LiveCorrection[];
  readonly activeUserId: string | undefined;
  readonly liveAssistantIds?: readonly string[] | undefined;
  readonly streamPosition: StreamPosition | undefined;
  readonly deferred: readonly { text: string; rowId: string | undefined }[];
};
export function decodeBotConversation(value: unknown): BotConversation {
  const data = record(value);
  const sessionId = identity(data.session_id);
  if (!sessionId) throw new ClientError('INVALID_RESPONSE');
  const inflight = optionalRecord(data.inflight);
  const assistant = boundedText(inflight?.assistant);
  const corrections =
    ownerInput({ display_kind: inflight?.display_kind }) && Array.isArray(inflight?.corrections)
      ? rows(inflight.corrections)
          .slice(0, 128)
          .map((value) => boundedText(value, 16000))
      : [];
  const offsets = inflight?.correction_offsets;
  const correctionIds = Array.isArray(data.correction_row_ids) ? data.correction_row_ids : [];
  const characters = Array.from(assistant);
  const usable =
    Array.isArray(offsets) &&
    offsets.length === corrections.length &&
    offsets.every(
      (offset, index) =>
        typeof offset === 'number' &&
        Number.isSafeInteger(offset) &&
        offset >= 0 &&
        offset <= characters.length &&
        (!index || offset >= offsets[index - 1]),
    );
  return {
    sessionId,
    history: decodeHistory(data),
    running: data.running === true,
    inflight: assistant,
    corrections: corrections.map((text, index) => ({
      text,
      offset: usable ? characters.slice(0, offsets[index]).join('').length : undefined,
      rowId: identity(correctionIds[index]),
    })),
    activeUserId: identity(data.active_user_row_id),
    liveAssistantIds:
      data.live_assistant_row_ids === undefined
        ? undefined
        : rows(data.live_assistant_row_ids).map((value) => {
            const id = identity(value);
            if (!id) throw new ClientError('INVALID_RESPONSE');
            return id;
          }),
    streamPosition: decodeStreamPosition(data.stream_position),
    deferred: Array.isArray(data.deferred_prompts)
      ? rows(data.deferred_prompts)
          .slice(0, 128)
          .map(record)
          .filter(ownerInput)
          .map((prompt) => {
            return { text: boundedText(prompt.text, 16000), rowId: identity(prompt.row_id) };
          })
      : [],
  };
}
export function approvalKey(target: ApprovalTarget): string {
  return JSON.stringify(
    target.kind === 'chat'
      ? ['chat', target.sessionId, target.requestId]
      : [
          'room',
          target.roomId,
          target.memberId,
          target.taskId,
          target.executionGeneration,
          target.requestId,
        ],
  );
}

export type SharedConversationFile = {
  id: string;
  name: string;
  kind: string;
  size: number;
  state: string;
  created?: number;
};
export function decodeSharedFiles(value: unknown): SharedConversationFile[] {
  const data = record(value);
  return rows(data.files).map((item) => {
    const file = record(item);
    if (
      typeof file.id !== 'string' ||
      !/^[A-Za-z0-9_-]{43}$/.test(file.id) ||
      typeof file.name !== 'string' ||
      !file.name ||
      file.name.length > 255 ||
      typeof file.kind !== 'string' ||
      file.kind.length > 64 ||
      typeof file.state !== 'string' ||
      file.state.length > 64 ||
      typeof file.size !== 'number' ||
      !Number.isSafeInteger(file.size) ||
      file.size < 0
    )
      throw new ClientError('INVALID_RESPONSE');
    return {
      id: file.id,
      name: file.name,
      kind: file.kind,
      size: file.size,
      state: file.state,
      ...(typeof file.created === 'number' && Number.isFinite(file.created)
        ? { created: file.created }
        : {}),
    };
  });
}

export type ChatSend = {
  sessionId: string;
  text: string;
  attachments?: { ids: readonly [string, ...string[]]; requestId: string };
};
export type ConversationTarget =
  { kind: 'chat'; sessionId: string } | { kind: 'room'; roomId: string };
