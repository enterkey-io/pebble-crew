import { useEffect, useRef, useState } from 'react';
import type { RefObject } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { Button } from '@/components/ui/button';

type Direction = 'above' | 'below';
type Signal = 'unread' | 'attention';
type Destinations = Record<Signal, Record<Direction, HTMLElement | undefined>>;
/** How many chats with each signal sit outside the visible list, by direction. */
type Counts = Record<Signal, Record<Direction, number>>;
const none = (): Counts => ({
  unread: { above: 0, below: 0 },
  attention: { above: 0, below: 0 },
});

export function useSidebarSignals({
  scroll,
  header,
  footer,
  enabled,
}: {
  scroll: RefObject<HTMLDivElement | null>;
  header: RefObject<HTMLDivElement | null>;
  footer: RefObject<HTMLElement | null>;
  enabled: boolean;
}) {
  const targets = useRef<Destinations>({
    unread: { above: undefined, below: undefined },
    attention: { above: undefined, below: undefined },
  });
  const [edges, setEdges] = useState<Counts>(none);
  useEffect(() => {
    const list = scroll.current;
    const top = header.current;
    const bottom = footer.current;
    if (!enabled || !list || !top || !bottom) return;
    let frame = 0;
    const measure = () => {
      frame = 0;
      const bounds = list.getBoundingClientRect();
      const start = Math.max(0, bounds.top, top.getBoundingClientRect().bottom);
      const end = Math.min(window.innerHeight, bounds.bottom, bottom.getBoundingClientRect().top);
      const destinations: Destinations = {
        unread: { above: undefined, below: undefined },
        attention: { above: undefined, below: undefined },
      };
      const next = none();
      for (const signal of ['unread', 'attention'] as const) {
        const visible = new Set<string>();
        const hidden: { key: string; element: HTMLElement; center: number }[] = [];
        for (const marker of list.querySelectorAll<HTMLElement>(`[data-${signal}-chat]`)) {
          const key =
            signal === 'unread' ? marker.dataset.unreadChat : marker.dataset.attentionChat;
          const element = marker.closest<HTMLElement>('[data-unread-target]');
          if (!key || !element) continue;
          const rect = (element.querySelector('.status-dot') ?? element).getBoundingClientRect();
          if (!rect.height) continue;
          const center = rect.top + rect.height / 2;
          if (center >= start && center <= end) visible.add(key);
          else hidden.push({ key, element, center });
        }
        const target = destinations[signal];
        const counted = { above: new Set<string>(), below: new Set<string>() };
        let nearestAbove = -Infinity;
        let nearestBelow = Infinity;
        for (const item of hidden) {
          if (visible.has(item.key)) continue;
          if (item.center < start) {
            counted.above.add(item.key);
            if (item.center > nearestAbove) {
              nearestAbove = item.center;
              target.above = item.element;
            }
          } else if (item.center > end) {
            counted.below.add(item.key);
            if (item.center < nearestBelow) {
              nearestBelow = item.center;
              target.below = item.element;
            }
          }
        }
        next[signal] = { above: counted.above.size, below: counted.below.size };
      }
      targets.current = destinations;
      setEdges((current) => (JSON.stringify(current) === JSON.stringify(next) ? current : next));
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(measure);
    };
    const onScroll = (event: Event) => {
      if (event.target === list || event.target === document) schedule();
    };
    const mutations = new MutationObserver(schedule);
    mutations.observe(list, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ['data-unread-chat', 'data-attention-chat'],
    });
    const resize = new ResizeObserver(schedule);
    for (const element of [list, top, bottom, ...list.children]) resize.observe(element);
    document.addEventListener('scroll', onScroll, { capture: true, passive: true });
    window.addEventListener('resize', schedule);
    list.addEventListener('transitionend', schedule);
    schedule();
    return () => {
      cancelAnimationFrame(frame);
      mutations.disconnect();
      resize.disconnect();
      document.removeEventListener('scroll', onScroll, true);
      window.removeEventListener('resize', schedule);
      list.removeEventListener('transitionend', schedule);
    };
  }, [enabled, scroll, header, footer]);

  function jump(signal: Signal, direction: Direction) {
    const element = targets.current[signal][direction];
    const list = scroll.current;
    if (!element || !list || !header.current || !footer.current) return;
    const bounds = list.getBoundingClientRect();
    const start = Math.max(0, bounds.top, header.current.getBoundingClientRect().bottom);
    const end = Math.min(
      window.innerHeight,
      bounds.bottom,
      footer.current.getBoundingClientRect().top,
    );
    const rect = element.getBoundingClientRect();
    const options: ScrollToOptions = {
      top: rect.top + rect.height / 2 - (start + end) / 2,
      behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
    };
    if (getComputedStyle(list).overflowY === 'visible') window.scrollBy(options);
    else list.scrollBy(options);
  }
  return {
    unread: enabled ? edges.unread : { above: 0, below: 0 },
    attention: enabled ? edges.attention : { above: 0, below: 0 },
    jump,
  };
}

/**
 * A glass pill floating at the list's edge: "3 unread ⌄" (DESIGN.md, Unread pill).
 * Tapping scrolls to the nearest such chat without opening it.
 */
export function SidebarSignalJump({
  kind,
  direction,
  count,
  onClick,
}: {
  kind: Signal;
  direction: Direction;
  count: number;
  onClick: () => void;
}) {
  const Chevron = direction === 'above' ? ChevronUp : ChevronDown;
  const text =
    kind === 'attention' ? `${count} need${count === 1 ? 's' : ''} you` : `${count} unread`;
  return (
    <div className={`pc-unread-jump pc-unread-jump-${direction}`}>
      <Button
        variant="glass"
        size="sm"
        className="h-9 gap-1.5 bg-popover px-3.5 hover:bg-popover"
        onClick={onClick}
      >
        <span
          className="status-dot size-2"
          data-status={kind === 'attention' ? 'attention' : undefined}
          aria-hidden="true"
        />
        {text}
        <span className="sr-only">
          {kind === 'attention' ? ` ${direction}` : ` messages ${direction}`}
        </span>
        <Chevron aria-hidden="true" />
      </Button>
    </div>
  );
}
