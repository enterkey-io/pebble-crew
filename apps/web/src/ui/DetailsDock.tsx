import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { animate, motion, useMotionValue, useTransform, frame, cancelFrame } from 'motion/react';
import { PHONE_QUERY, useMedia, useTransitions } from './motion';

const widthKey = 'pebble-crew.document-width';
const minimumWidth = 280;
const maximumWidth = 960;

function readDocumentWidth() {
  try {
    const width = Number(localStorage.getItem(widthKey));
    if (width >= minimumWidth && width <= maximumWidth) return width;
  } catch {
    // The viewer can be resized with storage disabled.
  }
}

function rememberDocumentWidth(width?: number) {
  try {
    if (width === undefined) localStorage.removeItem(widthKey);
    else localStorage.setItem(widthKey, String(width));
  } catch {
    // Keep the chosen width in memory when storage is disabled.
  }
}

type DockProps = {
  open: boolean;
  children: ReactNode;
  onFrame: () => void;
  document?: boolean;
  expanded?: boolean;
};

/**
 * Pebble details and the document reader. On a phone they are a page that
 * slides over the chat from the right (DESIGN.md, Pebble details); wider
 * screens dock them beside the chat.
 */
export function DetailsDock(props: DockProps) {
  const phone = useMedia(PHONE_QUERY);
  return phone ? <PhoneDetailsPage {...props} /> : <SideDock {...props} />;
}

/**
 * A full-screen page over the chat, covering the status bar and home indicator
 * zones with its own background. It slides in and back out sideways; the chat
 * keeps its width, so nothing under it reflows.
 */
function PhoneDetailsPage({ open, children, document = false }: DockProps) {
  const transitions = useTransitions();
  const panel = useRef<HTMLElement>(null);
  const offset = useMotionValue(open ? 0 : 100);
  const x = useTransform(offset, (value) => `${value}%`);
  const [shown, setShown] = useState(open);
  useEffect(() => {
    if (open) setShown(true);
    const animation = animate(offset, open ? 0 : 100, {
      ...transitions.spring('smooth'),
      onComplete: () => {
        if (!open) setShown(false);
      },
    });
    return () => animation.stop();
  }, [open, offset, transitions]);
  useEffect(() => {
    if (!open || document) return;
    const frame = requestAnimationFrame(() => {
      panel.current?.querySelector<HTMLElement>('button')?.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(frame);
  }, [open, document]);
  return (
    <motion.aside
      ref={panel}
      className="pc-details-slot"
      data-phone=""
      aria-label={document ? 'Document' : 'Conversation details'}
      style={{ x, visibility: shown ? 'visible' : 'hidden' }}
      inert={!open}
      aria-hidden={!open}
    >
      <div
        id={document ? 'pebble-document-panel' : undefined}
        className="pc-details-fixed safe-screen"
      >
        {children}
      </div>
    </motion.aside>
  );
}

/** A single width drives both the main boundary and the adjacent panel. */
function SideDock({ open, children, onFrame, document = false, expanded = false }: DockProps) {
  const wide = useMedia('(min-width:1400px)');
  const [preferred, setPreferred] = useState(readDocumentWidth);
  const [available, setAvailable] = useState(() => window.innerWidth);
  const documentDefault = wide ? 560 : 400;
  const max = Math.min(maximumWidth, available - Math.min(360, Math.round(available * 0.45)));
  const min = Math.min(minimumWidth, max);
  const clamp = (size: number) => Math.min(max, Math.max(min, Math.round(size)));
  const target = document ? clamp(preferred ?? documentDefault) : wide ? 320 : 288;
  const transitions = useTransitions();
  const width = useMotionValue(open ? target : 0);
  const panel = useRef<HTMLElement>(null);
  const drag = useRef<{ id: number; x: number; width: number } | null>(null);
  useLayoutEffect(() => {
    const container = panel.current?.parentElement;
    if (!container || !open || !document) return;
    const measure = () => setAvailable(container.clientWidth);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(container);
    return () => {
      drag.current = null;
      observer.disconnect();
    };
  }, [open, document]);

  function resize(size: number) {
    const next = clamp(size);
    setPreferred(next);
    width.jump(next);
    return next;
  }

  useEffect(() => {
    const update = () => frame.postRender(onFrame);
    const stop = width.on('change', update);
    return () => {
      stop();
      cancelFrame(onFrame);
    };
  }, [width, onFrame]);
  useEffect(() => {
    const animation = animate(width, open ? target : 0, transitions.spring('smooth'));
    return () => animation.stop();
  }, [open, target, transitions, width]);
  return (
    <motion.aside
      ref={panel}
      className="pc-details-slot relative"
      aria-label={expanded ? undefined : document ? 'Document' : 'Conversation details'}
      role={expanded ? 'presentation' : undefined}
      style={{ width }}
      inert={!open}
      aria-hidden={!open}
    >
      {open && document && !expanded && max > min && (
        <div
          role="separator"
          aria-label="Resize document viewer"
          aria-controls="pebble-document-panel"
          aria-orientation="vertical"
          aria-valuemin={min}
          aria-valuemax={max}
          aria-valuenow={target}
          aria-valuetext={`${target} pixels`}
          tabIndex={0}
          className="absolute inset-y-0 left-0 z-10 w-3 cursor-col-resize touch-none before:absolute before:inset-y-0 before:left-0 before:w-px before:bg-sidebar-border hover:before:bg-muted-foreground focus-visible:before:bg-muted-foreground"
          onPointerDown={(event) => {
            if (!event.isPrimary || event.button !== 0) return;
            event.currentTarget.setPointerCapture(event.pointerId);
            event.currentTarget.focus({ preventScroll: true });
            drag.current = { id: event.pointerId, x: event.clientX, width: width.get() };
          }}
          onPointerMove={(event) => {
            const start = drag.current;
            if (start?.id === event.pointerId) resize(start.width + start.x - event.clientX);
          }}
          onLostPointerCapture={(event) => {
            if (drag.current?.id !== event.pointerId) return;
            drag.current = null;
            rememberDocumentWidth(clamp(width.get()));
          }}
          onDoubleClick={() => {
            setPreferred(undefined);
            width.jump(clamp(documentDefault));
            rememberDocumentWidth();
          }}
          onKeyDown={(event) => {
            const step = event.shiftKey ? 64 : 16;
            const size =
              event.key === 'ArrowLeft'
                ? target + step
                : event.key === 'ArrowRight'
                  ? target - step
                  : event.key === 'Home'
                    ? min
                    : event.key === 'End'
                      ? max
                      : undefined;
            if (size === undefined) return;
            event.preventDefault();
            rememberDocumentWidth(resize(size));
          }}
        />
      )}
      <div
        id={document ? 'pebble-document-panel' : undefined}
        className="pc-details-fixed"
        data-expanded={expanded || undefined}
        role={expanded ? 'dialog' : undefined}
        aria-label={expanded ? 'Document' : undefined}
        aria-modal={expanded || undefined}
        style={{ width: expanded ? '100%' : target }}
      >
        {children}
      </div>
    </motion.aside>
  );
}
