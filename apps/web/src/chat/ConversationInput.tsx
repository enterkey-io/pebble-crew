import { useRef, useState, useSyncExternalStore } from 'react';
import type { ReactNode, RefObject } from 'react';
import type { SessionClient, WorkspaceBot } from '@hermes-client/protocol';
import { PromptInputFrame, PromptInputField } from '../components/ai-elements/prompt-input';
import { CommandSuggestions } from './CommandSuggestions';
import type { CommandSuggestionsHandle } from './CommandSuggestions';
import { MentionSuggestions, useMentionSuggestions } from './MentionSuggestions';
import { ComposerOverlay } from './ComposerOverlay';
import { ComposerAction } from './ComposerAction';
import { useComposerSize } from './use-composer-size';
import { useMedia } from '../ui/motion';
import type { useUploads } from './uploads';
import type { ReplyQuote } from './reply-quote';
import { IconButton } from '../components/ui/icon-button';
import { Reply, X } from 'lucide-react';

/** The input owns keystroke renders; navigation and send receipts can still restore its draft. */
export class ComposerDraft {
  #value = '';
  #listeners = new Set<() => void>();
  get = () => this.#value;
  subscribe = (listener: () => void) => {
    this.#listeners.add(listener);
    return () => {
      this.#listeners.delete(listener);
    };
  };
  set(value: string) {
    if (value === this.#value) return;
    this.#value = value;
    for (const listener of this.#listeners) listener();
  }
}

export function ConversationInput({
  draft,
  field,
  client,
  conversation,
  active,
  target,
  title,
  busy,
  blocked,
  running,
  stopping,
  uploads,
  onEdit,
  onSend,
  onStop,
  beforeAction,
  quote,
  onClearQuote,
  panel,
  children,
}: {
  draft: ComposerDraft;
  field: RefObject<HTMLTextAreaElement | null>;
  client: SessionClient;
  conversation: string;
  active: boolean;
  target: { kind: 'bot'; sessionId: string } | { kind: 'room'; bots: WorkspaceBot[] } | undefined;
  title: string;
  busy: boolean;
  blocked: boolean;
  running: boolean;
  stopping: boolean;
  uploads: ReturnType<typeof useUploads>;
  onEdit: (value: string) => void;
  onSend: (command?: string) => void;
  onStop: () => void;
  beforeAction?: ReactNode;
  /** A reply quote shown above the field and sent with the message. */
  quote?: ReplyQuote | undefined;
  onClearQuote?: () => void;
  /** A panel opened from the composer, such as the model picker. It replaces the menus. */
  panel?: ReactNode;
  children: ReactNode;
}) {
  const value = useSyncExternalStore(draft.subscribe, draft.get);
  const touchKeyboard = useMedia('(pointer: coarse)');
  const [caret, setCaret] = useState(0);
  const [focused, setFocused] = useState(false);
  const commands = useRef<CommandSuggestionsHandle>(null);
  function edit(text: string) {
    draft.set(text);
    onEdit(text);
  }
  const mentions = useMentionSuggestions({
    value,
    caret,
    input: field,
    bots: target?.kind === 'room' ? target.bots : [],
    onChoose(text, position) {
      edit(text);
      setCaret(position);
    },
  });
  useComposerSize(field, value, conversation, active);
  const hasMessage = !!value.trim() || uploads.files.length > 0;
  const composing = focused || hasMessage;
  return (
    <div className="pc-composer-anchor pc-composer-width">
      <ComposerOverlay>
        {panel ?? (
          <>
            {target?.kind === 'bot' && (
              <CommandSuggestions
                ref={commands}
                client={client}
                enabled={!blocked && !busy}
                sessionId={target.sessionId}
                text={value}
                onChoose={(text, execute) => {
                  edit(text);
                  field.current?.focus();
                  if (execute) onSend(text);
                }}
              />
            )}
            <MentionSuggestions suggestions={mentions} />
          </>
        )}
      </ComposerOverlay>
      {quote && (
        <div className="pc-reply-quote" role="group" aria-label="Replying to">
          <Reply aria-hidden="true" />
          <span>{quote.excerpt}</span>
          <IconButton label="Cancel reply" icon={X} onClick={onClearQuote} />
        </div>
      )}
      <PromptInputFrame
        className="pc-composer pc-composer-row gap-1.5 p-[6px]"
        autoComplete="off"
        onSubmit={(e) => {
          e.preventDefault();
          onSend();
        }}
        onClick={(e) => {
          if (e.target === e.currentTarget) field.current?.focus();
        }}
      >
        {children}
        <PromptInputField
          className="first:pl-4 text-[length:var(--draft-font-size)] leading-normal md:text-[length:var(--draft-font-size)]"
          sizing="fixed"
          ref={field}
          rows={1}
          aria-label="Message"
          enterKeyHint={touchKeyboard ? 'enter' : 'send'}
          autoComplete="off"
          placeholder={target ? (quote ? 'Reply…' : `Message ${title}`) : 'Choose a conversation'}
          value={value}
          {...mentions.inputProps}
          disabled={!target}
          maxLength={16000}
          onPaste={(e) => {
            if (
              !blocked &&
              !busy &&
              client.supportsAttachments &&
              target?.kind === 'bot' &&
              e.clipboardData.files.length
            ) {
              e.preventDefault();
              uploads.add([...e.clipboardData.files]);
            }
          }}
          onChange={(e) => {
            edit(e.target.value);
            setCaret(e.target.selectionStart);
          }}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          onSelect={(e) => setCaret(e.currentTarget.selectionStart)}
          onKeyDown={(e) => {
            if (touchKeyboard && e.key === 'Enter') {
              if (
                target?.kind === 'bot' &&
                !e.shiftKey &&
                !e.nativeEvent.isComposing &&
                value.trim().toLowerCase() === '/model'
              ) {
                e.preventDefault();
                onSend();
              }
              return;
            }
            if (
              !e.nativeEvent.isComposing &&
              (mentions.key(e.key) || commands.current?.key(e.key))
            ) {
              e.preventDefault();
              return;
            }
            if (e.key === 'Escape' && quote && onClearQuote) {
              e.preventDefault();
              onClearQuote();
              return;
            }
            if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              onSend();
            }
          }}
        />
        {beforeAction}
        <ComposerAction
          mode={
            running && !composing
              ? stopping
                ? 'stopping'
                : 'stop'
              : hasMessage || running
                ? 'send'
                : 'idle'
          }
          disabled={
            running && !composing
              ? stopping || blocked
              : !target || !hasMessage || !uploads.ready || busy || blocked
          }
          onStop={onStop}
        />
      </PromptInputFrame>
    </div>
  );
}
