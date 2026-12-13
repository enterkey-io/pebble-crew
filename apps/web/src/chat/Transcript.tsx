import { toolGroupIcon } from '../components/ai-elements/activity-icons';
import { Activity as ActivityIcon } from 'lucide-react';
import { documentFormat } from '@hermes-client/protocol';
import { useDocumentActions } from '../documents/DocumentReader';
import { IconButton } from '../components/ui/icon-button';
import { Eye } from 'lucide-react';
import {
  Attachment,
  AttachmentMedia,
  AttachmentContent,
  AttachmentTitle,
  AttachmentDescription,
  AttachmentTrigger,
} from '../components/ui/attachment';
import { FileText } from 'lucide-react';
import { fileSize } from './FilesPanel';
import { Message } from '../components/ai-elements/message';
import { ChainOfThought } from '../components/ai-elements/chain-of-thought';
import { Tool } from '../components/ai-elements/tool';
import { memo, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import type { SessionClient } from '@hermes-client/protocol';
import { motion, useReducedMotion } from 'motion/react';
import { spring } from '../ui/motion';
import type { MentionIndex } from './mentions';
import { MessageBody } from '../MessageBody';
import { MessageActions, messageMenuItems } from './MessageActions';
import { MessageFocus, useMessageFocus } from './MessageFocus';
import { quoteExcerpt, type ReplyQuote } from './reply-quote';
import { messageDate } from '../conversation';
import { CardPositions, projectTimeline } from './presentation';
import { timeMarkers } from './time-markers';
import { useUnreadDivider } from './unread-divider';
import type { TranscriptCard } from './presentation';
import type { ChatMessage } from '../conversation';
import { MessageReactions } from './MessageReactions';
import type { ReactionAction } from './MessageReactions';
import { ActivityLine } from './ActivityLine';
import { ownerBubbleStyle } from './bubble-color';
import { GeneratedImage } from './generated-media';
export function Transcript({
  conversationKey,
  messages,
  title,
  crew,
  liveIds,
  running,
  activity,
  children,
  authorName,
  authorAvatar,
  onDownloadFile,
  onReact,
  client,
  sessionId,
  ownerColor,
  footer,
  cards = [],
  suppressedTools,
  mentions,
  readCursor,
  hasEarlier = false,
  onReply,
}: {
  conversationKey: string;
  messages: ChatMessage[];
  title: string;
  crew: boolean;
  liveIds: ReadonlySet<string>;
  running: boolean;
  activity: string;
  children?: ReactNode;
  authorName: (name: string) => string;
  authorAvatar?: (name: string) => ReactNode;
  onDownloadFile: (file: { id: string; name: string }) => void;
  onReact?: ReactionAction | undefined;
  client?: SessionClient | undefined;
  sessionId?: string | undefined;
  ownerColor?: string | undefined;
  footer?: ReactNode;
  cards?: readonly TranscriptCard[];
  suppressedTools?: ReadonlySet<string>;
  mentions?: MentionIndex | undefined;
  /** The owner's saved read position; NEW marks the first pebble message after it. */
  readCursor?: number | undefined;
  /** Older history pages exist, so the unread boundary may not be loaded yet. */
  hasEarlier?: boolean;
  /** Puts a quote of the message above the composer. */
  onReply?: ((quote: ReplyQuote) => void) | undefined;
}) {
  const content = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  const openDocument = useDocumentActions();
  const callbacks = useRef({ onReact, onDownloadFile, openDocument, onReply });
  useLayoutEffect(() => {
    callbacks.current = { onReact, onDownloadFile, openDocument, onReply };
  });
  const actions = useMemo(
    () => ({
      react: async (id: string, emoji: string | null) => {
        await callbacks.current.onReact?.(id, emoji);
      },
      download: (file: { id: string; name: string }) => callbacks.current.onDownloadFile(file),
      reply: (quote: ReplyQuote) => callbacks.current.onReply?.(quote),
      open: (request: Parameters<NonNullable<typeof openDocument>>[0]) =>
        callbacks.current.openDocument?.(request),
    }),
    [],
  );

  const positions = useRef({ conversationKey, value: new CardPositions() });
  if (positions.current.conversationKey !== conversationKey)
    positions.current = { conversationKey, value: new CardPositions() };
  const visible = suppressedTools?.size
    ? messages.filter(
        (m) =>
          m.role !== 'tool' ||
          !m.toolCallId ||
          !suppressedTools.has(JSON.stringify([m.toolCallId, m.timestamp])),
      )
    : messages;
  const timeline = projectTimeline(visible, positions.current.value.place(visible, cards));
  const firstUnreadId = useUnreadDivider(conversationKey, readCursor, visible, hasEarlier);
  const keys = timeline.map((item, i) =>
    item.kind === 'card'
      ? item.card.id
      : item.kind === 'activity'
        ? item.id
        : (item.message.renderKey ?? item.message.id ?? `pending-${i}`),
  );
  const authorKey = JSON.stringify(
    crew ? [...new Set(visible.flatMap((m) => (m.author ? [m.author] : [])))] : [],
  );
  const authors = useMemo(() => {
    // Author membership and renderer identity cover this projection; token text does not.
    const names = crew ? [...new Set(visible.flatMap((m) => (m.author ? [m.author] : [])))] : [];
    return new Map(
      names.map((name) => [
        name,
        <span className="inline-flex items-center gap-2" key={name}>
          <span aria-hidden="true" className="shrink-0 [&_.agent-avatar]:size-5">
            {authorAvatar?.(name)}
          </span>
          {authorName(name)}
        </span>,
      ]),
    );
  }, [authorKey, authorName, authorAvatar, crew]);
  const signature = JSON.stringify(keys);
  const [seen, setSeen] = useState(() => ({ conversationKey, keys: new Set(keys) }));
  useLayoutEffect(() => {
    // Retain exact measured geometry before deferring browser layout/paint.
    // Estimated heights move the reader when older pages are prepended.
    const nodes = [
      ...(content.current?.querySelectorAll<HTMLElement>('[data-message-phase="committed"]') ?? []),
    ].filter(
      (node) =>
        node.style.contentVisibility !== 'auto' &&
        !node.querySelector('.message-image,.generated-file,video,img'),
    );
    const heights = nodes.map((node) => node.getBoundingClientRect().height);
    nodes.forEach((node, index) => {
      node.style.containIntrinsicSize = `auto ${heights[index]}px`;
      node.style.contentVisibility = 'auto';
    });
  }, [signature, conversationKey]);
  useLayoutEffect(() => {
    setSeen({ conversationKey, keys: new Set<string>(JSON.parse(signature)) });
  }, [conversationKey, signature]);
  const markers = timeMarkers(
    timeline.map((item) =>
      item.kind === 'activity'
        ? undefined
        : item.kind === 'card'
          ? item.card.createdAt === undefined
            ? undefined
            : new Date(item.card.createdAt)
          : messageDate(item.message.timestamp),
    ),
    new Date(),
  );
  return (
    <div ref={content} className="pc-messages">
      {children}
      {timeline.map((item, i) => {
        if (item.kind === 'activity')
          return (
            <div className="activity-group" key={item.id}>
              <ChainOfThought
                icon={
                  item.messages.some((m) => m.role === 'tool')
                    ? toolGroupIcon(item.messages.map((m) => m.toolName ?? ''))
                    : ActivityIcon
                }
                state="unknown"
                title={
                  item.messages.some((m) => m.role === 'tool')
                    ? `${item.messages.length} tool ${item.messages.length === 1 ? 'call' : 'calls'}`
                    : 'Activity'
                }
              >
                <div className="grid gap-3">
                  {item.messages.map((m, index) => (
                    <Tool
                      key={m.id ?? index}
                      id={m.id ?? String(index)}
                      icon={m.role === 'tool' ? undefined : ActivityIcon}
                      name={m.toolName ?? 'Update'}
                      state="unknown"
                      defaultOpen
                      input={m.context}
                      output={m.text.trim() ? m.text : undefined}
                    />
                  ))}
                </div>
              </ChainOfThought>
            </div>
          );
        const timeLabel = markers[i];
        if (item.kind === 'card')
          return (
            <div key={item.card.id} data-timeline-card={item.card.id}>
              {timeLabel && <ChatTime label={timeLabel} />}
              {item.card.content}
            </div>
          );
        const m = item.message;
        const key = m.renderKey ?? m.id ?? `pending-${i}`;
        const live = !!m.id && liveIds.has(m.id);
        const author =
          crew && m.role === 'assistant'
            ? m.author
              ? authors.get(m.author)
              : live
                ? title
                : 'Crew member'
            : undefined;
        return (
          <TranscriptMessage
            key={key}
            rowKey={key}
            m={m}
            mentions={mentions}
            timeLabel={timeLabel}
            unread={!!m.id && m.id === firstUnreadId}
            live={live}
            entering={seen.conversationKey === conversationKey && !seen.keys.has(key)}
            reduced={!!reduced}
            author={author}
            title={title}
            crew={crew}
            ownerColor={ownerColor}
            client={client}
            sessionId={sessionId}
            conversationKey={conversationKey}
            onReact={onReact ? actions.react : undefined}
            onDownloadFile={actions.download}
            onReply={onReply ? actions.reply : undefined}
            openDocument={openDocument ? actions.open : undefined}
          />
        );
      })}
      {footer}
      <ActivityLine
        key={conversationKey}
        active={!!conversationKey && running && !!activity}
        label={activity === 'Stop requested' ? 'Stopping' : activity}
      />
    </div>
  );
}

function ChatTime({ label }: { label: string }) {
  return <p className="pc-chat-time mb-4 text-center text-xs text-muted-foreground">{label}</p>;
}

const TranscriptMessage = memo(function TranscriptMessage({
  m,
  mentions,
  rowKey,
  timeLabel,
  unread,
  live,
  entering,
  reduced,
  author,
  title,
  crew,
  ownerColor,
  client,
  sessionId,
  conversationKey,
  onReact,
  onDownloadFile,
  onReply,
  openDocument,
}: {
  m: ChatMessage;
  mentions: MentionIndex | undefined;
  rowKey: string;
  timeLabel: string | undefined;
  unread: boolean;
  live: boolean;
  entering: boolean;
  reduced: boolean;
  author: ReactNode;
  title: string;
  crew: boolean;
  ownerColor: string | undefined;
  client: SessionClient | undefined;
  sessionId: string | undefined;
  conversationKey: string;
  onReact: ReactionAction | undefined;
  onDownloadFile: (file: { id: string; name: string }) => void;
  onReply: ((quote: ReplyQuote) => void) | undefined;
  openDocument: ReturnType<typeof useDocumentActions>;
}) {
  const date = messageDate(m.timestamp);
  const react =
    m.id && !m.id.startsWith('pending-') && (crew || /^[1-9]\d*$/.test(m.id)) ? onReact : undefined;
  const hasActions = !!(m.text.trim() || m.files?.length);
  const reply =
    onReply && m.id && !m.id.startsWith('pending-') && m.text.trim()
      ? () => onReply({ id: m.id!, excerpt: quoteExcerpt(m.text) })
      : undefined;
  const focus = useMessageFocus(hasActions && !live);
  return (
    <motion.div
      className="message-group"
      initial={entering && !reduced ? { opacity: 0, y: 10 } : false}
      animate={{ opacity: 1, y: 0 }}
      transition={spring('smooth')}
      data-message-id={m.id ?? rowKey}
      data-message-role={m.role}
      data-message-phase={live ? 'live' : 'committed'}
      key={rowKey}
    >
      {timeLabel && <ChatTime label={timeLabel} />}
      {unread && (
        <p className="pc-new-divider" role="separator" aria-label="New messages">
          NEW
        </p>
      )}
      <Message
        id={m.id ?? rowKey}
        role={m.role === 'user' ? 'user' : crew ? 'member' : 'agent'}
        state={live ? 'live' : 'committed'}
        author={author}
        style={m.role === 'user' ? ownerBubbleStyle(ownerColor) : undefined}
        reactions={
          m.reactions?.length ? (
            <MessageReactions
              id={m.id ?? ''}
              reactions={m.reactions ?? []}
              agentName={title}
              onReact={react}
            />
          ) : undefined
        }
        bubbleProps={focus.bubbleProps}
        actions={
          hasActions && (
            <MessageActions
              id={m.id}
              text={m.text}
              sent={date}
              reactions={m.reactions ?? []}
              onReact={onReact}
              canReact={!!react}
              onReply={reply}
            />
          )
        }
      >
        {m.text.trim() &&
          (m.role === 'user' ? (
            <LongOwnerText text={m.text}>
              {(text) => (
                <MessageBody
                  text={text}
                  owner
                  mentions={mentions}
                  sessionId={sessionId}
                  rowId={m.id}
                  conversationKey={conversationKey}
                />
              )}
            </LongOwnerText>
          ) : (
            <MessageBody
              text={m.text}
              mentions={mentions}
              client={client}
              sessionId={sessionId}
              rowId={m.id}
              conversationKey={conversationKey}
            />
          ))}
        {m.files?.map((file) =>
          client && sessionId && /\.(?:png|jpe?g|webp)$/i.test(file.name) ? (
            <GeneratedImage
              key={file.id}
              source={file.id}
              alt={file.name}
              upload={{ client, sessionId }}
            />
          ) : (
            <Attachment key={file.id} className="message-file my-1" size="sm" state="done">
              <AttachmentMedia>
                <FileText />
              </AttachmentMedia>
              <AttachmentContent>
                <AttachmentTitle>{file.name}</AttachmentTitle>
                <AttachmentDescription>{fileSize(file.size)}</AttachmentDescription>
              </AttachmentContent>
              {documentFormat(file.name) && openDocument && client && sessionId && (
                <IconButton
                  label={`View ${file.name}`}
                  icon={Eye}
                  onClick={() =>
                    openDocument({
                      name: file.name,
                      load: () => client.downloadFile(sessionId, file.id),
                    })
                  }
                />
              )}
              <AttachmentTrigger
                aria-label={`Download ${file.name}`}
                onClick={() => onDownloadFile(file)}
              />
            </Attachment>
          ),
        )}
      </Message>
      {focus.source && (
        <MessageFocus
          source={focus.source}
          onClose={focus.close}
          actions={{
            id: m.id,
            align: m.role === 'user' ? 'end' : 'start',
            reactions: m.reactions ?? [],
            onReact: react,
            onReply: reply,
            items: messageMenuItems(m.text, date),
          }}
        />
      )}
    </motion.div>
  );
});

/** Owner messages longer than this show a shortened preview until expanded. */
const LONG_MESSAGE = 420;
const PREVIEW = 260;

/** Shortens a long owner message with an ellipsis; tapping it or "Show all" expands it. */
function LongOwnerText({
  text,
  children,
}: {
  text: string;
  children: (text: string) => ReactNode;
}) {
  const [open, setOpen] = useState(false);
  if (text.length <= LONG_MESSAGE) return <>{children(text)}</>;
  const cut = text.slice(0, PREVIEW);
  const preview = `${cut.slice(0, Math.max(cut.lastIndexOf(' '), PREVIEW - 40)).trimEnd()}…`;
  return (
    <div className="long-message">
      <div
        className={open ? undefined : 'cursor-pointer'}
        onClick={(event) => {
          if (open || (event.target instanceof Element && event.target.closest('a,button'))) return;
          if (window.getSelection()?.toString()) return;
          setOpen(true);
        }}
      >
        {children(open ? text : preview)}
      </div>
      <button
        type="button"
        className="mt-1 text-xs font-medium opacity-75 underline-offset-2 hover:underline"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
      >
        {open ? 'Hide' : 'Show all'}
      </button>
    </div>
  );
}
