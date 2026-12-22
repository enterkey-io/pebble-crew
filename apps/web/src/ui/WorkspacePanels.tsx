import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { isInstalledWorkspace, useSwipePages } from './swipe-pages';
import { usePanelRef } from 'react-resizable-panels';
import { ResizablePanelGroup, ResizablePanel, ResizableHandle } from '../components/ui/resizable';
import { Swoosh } from './Swoosh';

const storageKey = 'pebble-crew.sidebar-width';
/** The folded sidebar's avatar column (DESIGN.md, Narrow avatar rail). */
const railWidth = 72;
function savedWidth() {
  try {
    const width = Number(localStorage.getItem(storageKey));
    if (Number.isFinite(width) && width >= 280 && width <= 960) return width;
  } catch {
    // Browser storage is optional for layout preferences.
  }
  return 352;
}
function rememberWidth(width: number) {
  try {
    localStorage.setItem(storageKey, String(Math.round(width)));
  } catch {
    // Resizing remains available without persistence.
  }
}

export function WorkspacePanels({
  navigation,
  phone,
  navigationOpen = false,
  onCloseNavigation,
  onOpenNavigation,
  onNavigationShown,
  swipeNavigation = false,
  documentExpanded = false,
  folded = false,
  children,
}: {
  navigation: ReactNode;
  phone: boolean;
  navigationOpen?: boolean;
  onCloseNavigation?: (restoreFocus?: boolean) => void;
  onOpenNavigation?: () => void;
  /** Phone only: home has finished sliding in, so the page it covered can change unseen. */
  onNavigationShown?: () => void;
  swipeNavigation?: boolean;
  documentExpanded?: boolean;
  /** The desktop sidebar is folded into the avatar rail. */
  folded?: boolean;
  children: ReactNode;
}) {
  const [initialWidth] = useState(savedWidth);
  const width = useRef(initialWidth);
  const panel = usePanelRef();
  const page = useRef<HTMLDivElement>(null);
  const sidebarScroll = useRef(0);
  const installed = phone && isInstalledWorkspace();
  const nativeSidebarScroll = installed && navigationOpen;
  useSwipePages(
    page,
    phone && swipeNavigation,
    navigationOpen,
    navigationOpen ? onCloseNavigation : onOpenNavigation,
  );
  const closeNavigation = useRef(onCloseNavigation);
  closeNavigation.current = onCloseNavigation;
  useEffect(() => {
    if (!phone || !navigationOpen) return;
    const escape = (event: KeyboardEvent) => {
      const interactiveLayer = event
        .composedPath()
        .some(
          (node) =>
            node instanceof Element &&
            node.matches('[role=dialog], [role=alertdialog], [role=menu], [role=listbox]'),
        );
      if (
        event.key === 'Escape' &&
        !interactiveLayer &&
        !document.querySelector(
          '[role=dialog][data-state=open], [role=alertdialog][data-state=open], [role=menu][data-state=open]',
        )
      ) {
        event.preventDefault();
        closeNavigation.current?.(true);
      }
    };
    document.addEventListener('keydown', escape);
    return () => document.removeEventListener('keydown', escape);
  }, [phone, navigationOpen]);
  const navigationShown = useRef(onNavigationShown);
  navigationShown.current = onNavigationShown;
  useEffect(() => {
    if (!phone || !navigationOpen) return;
    let left = false;
    const slides = page.current?.querySelector('.pc-mobile-conversation')?.getAnimations() ?? [];
    void Promise.allSettled(slides.map((slide) => slide.finished)).then(() => {
      if (!left) navigationShown.current?.();
    });
    return () => {
      left = true;
    };
  }, [phone, navigationOpen]);
  useLayoutEffect(() => {
    if (!phone) panel.current?.resize(folded ? railWidth : savedWidth());
  }, [phone, folded, panel]);
  useLayoutEffect(() => {
    if (!nativeSidebarScroll || !document.scrollingElement) return;
    const root = document.scrollingElement;
    root.scrollTop = sidebarScroll.current;
    const remember = () => {
      sidebarScroll.current = root.scrollTop;
    };
    document.addEventListener('scroll', remember, { passive: true });
    return () => {
      document.removeEventListener('scroll', remember);
      root.scrollTop = 0;
    };
  }, [nativeSidebarScroll]);
  return (
    <ResizablePanelGroup
      elementRef={page}
      orientation="horizontal"
      disabled={phone}
      resizeTargetMinimumSize={{ fine: 16, coarse: 32 }}
      className={phone ? 'pc-phone-pages' : undefined}
      data-navigation-open={phone ? navigationOpen : undefined}
      data-native-sidebar-scroll={nativeSidebarScroll || undefined}
      data-swipe-navigation={(installed && swipeNavigation) || undefined}
      // The panel library sets an inline `overflow: hidden`, which focus or scrollIntoView can
      // still scroll. Phone pages move only by transform, so clip them.
      style={
        phone ? { overflow: 'clip', ...(nativeSidebarScroll ? { height: 'auto' } : {}) } : undefined
      }
      onLayoutChanged={(_layout, meta) => {
        if (!phone && meta.isUserInteraction) rememberWidth(width.current);
      }}
    >
      <ResizablePanel
        id="navigation-panel"
        panelRef={panel}
        disabled={phone || folded}
        style={phone ? { display: 'contents' } : { overflow: 'clip' }}
        defaultSize={phone ? 0 : folded ? railWidth : initialWidth}
        minSize={phone ? 0 : folded ? railWidth : 280}
        maxSize={phone ? 0 : folded ? railWidth : 960}
        onResize={(size) => {
          if (!phone && !folded) width.current = size.inPixels;
        }}
        groupResizeBehavior="preserve-pixel-size"
      >
        <aside
          className={
            phone
              ? // When the page scrolls the list, its sticky header and footer clear the insets.
                `pc-mobile-navigation outline-none ${nativeSidebarScroll ? '' : 'safe-screen'}`
              : 'pc-rail sidebar'
          }
          data-folded={folded || undefined}
          role={phone ? 'region' : 'complementary'}
          tabIndex={phone ? -1 : undefined}
          aria-label={phone ? 'navigation' : 'Pebbles and crews'}
          aria-hidden={documentExpanded || (phone ? !navigationOpen : undefined)}
          inert={documentExpanded || (phone && !navigationOpen)}
        >
          {/* The frame pins the ribbon to the screen while the list scrolls over it. */}
          <div className="pc-swoosh-frame" aria-hidden="true">
            <Swoosh placement="rail" />
          </div>
          {navigation}
        </aside>
      </ResizablePanel>
      <ResizableHandle
        aria-label="Resize sidebar"
        disabled={phone || folded || documentExpanded}
        className="z-10 hidden cursor-col-resize bg-sidebar-border transition-colors after:w-3 hover:bg-muted-foreground focus-visible:bg-muted-foreground md:flex"
        onDoubleClick={() => {
          panel.current?.resize(352);
          rememberWidth(352);
        }}
      />
      <ResizablePanel
        id="conversation-panel"
        minSize={phone ? 0 : 360}
        className={
          phone ? 'pc-mobile-conversation safe-screen' : 'relative isolate flex min-h-0 min-w-0'
        }
        style={{ overflow: 'clip' }}
        aria-hidden={phone ? navigationOpen : undefined}
        inert={phone && navigationOpen}
      >
        <Swoosh placement="backdrop" />
        {children}
      </ResizablePanel>
    </ResizablePanelGroup>
  );
}
