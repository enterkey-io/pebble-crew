import { Button } from '../components/ui/button';
import { Icon } from './Icon';
import { useRef } from 'react';

/**
 * The composer's round action (DESIGN.md, Composer): Send while there is
 * something to send, Stop while a reply runs. An empty composer folds it away
 * (`idle`) and it grows back as you type; calls start from the chat header.
 */
export function ComposerAction({
  mode,
  disabled,
  onStop,
}: {
  mode: 'idle' | 'send' | 'stop' | 'stopping';
  disabled: boolean;
  onStop: () => void;
}) {
  const idle = mode === 'idle';
  const sending = idle || mode === 'send';
  const action = sending ? 'send' : 'stop';
  const pressed = useRef<typeof action | null>(null);
  return (
    <Button
      type={sending ? 'submit' : 'button'}
      variant="secondary"
      size="icon"
      className={`size-9 shrink-0 self-end rounded-full bg-foreground p-0 text-background transition-[width,min-width,margin,opacity,scale] duration-[var(--motion-overlay)] ease-[var(--ease-out)] hover:bg-foreground/90 motion-reduce:transition-none pointer-coarse:size-11 data-idle:pointer-events-none data-idle:-ms-1.5 data-idle:w-0! data-idle:min-w-0! data-idle:scale-60 data-idle:overflow-hidden data-idle:opacity-0! ${action}-button`}
      data-action={action}
      data-idle={idle || undefined}
      aria-label={sending ? 'Send message' : mode === 'stopping' ? 'Stopping' : 'Stop'}
      aria-hidden={idle || undefined}
      tabIndex={idle ? -1 : undefined}
      disabled={disabled || idle}
      onPointerDown={() => (pressed.current = action)}
      onPointerCancel={() => (pressed.current = null)}
      onBlur={() => (pressed.current = null)}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          if (event.repeat) {
            event.preventDefault();
            return;
          }
          pressed.current = action;
        }
      }}
      onClick={(event) => {
        const origin = pressed.current;
        pressed.current = null;
        if (origin && origin !== action) {
          event.preventDefault();
          return;
        }
        if (!sending) onStop();
      }}
    >
      <span className="pc-action-glyphs" aria-hidden="true">
        <span data-glyph="send">
          <Icon name="send" />
        </span>
        <span data-glyph="stop">
          <svg viewBox="0 0 24 24" fill="currentColor">
            <rect x="5" y="5" width="14" height="14" rx="2" />
          </svg>
        </span>
      </span>
    </Button>
  );
}
