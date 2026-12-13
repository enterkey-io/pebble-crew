import { Alert, AlertDescription } from '../components/ui/alert';
import { Typography } from '../components/ui/typography';
import type { LucideIcon } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { armHoldDrag, LIFT_SLOP, useHoldDrag } from './hold-drag';
import { X, MoreHorizontal, PanelLeftOpen } from 'lucide-react';
import { IconButton } from '../components/ui/icon-button';
import { Button } from '../components/ui/button';
import { Tabs as RootTabs, TabsList, TabsTrigger, TabsContent } from '../components/ui/tabs';
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuCheckboxItem,
  DropdownMenuSub,
  DropdownMenuSubTrigger,
  DropdownMenuSubContent,
} from '../components/ui/dropdown-menu';
import {
  ContextMenu,
  ContextMenuTrigger,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuCheckboxItem,
  ContextMenuSub,
  ContextMenuSubTrigger,
  ContextMenuSubContent,
  ContextMenuSeparator,
} from '../components/ui/context-menu';

export function Notice({ children, error = false }: { children: ReactNode; error?: boolean }) {
  return (
    <Alert variant={error ? 'destructive' : 'default'} role={error ? 'alert' : 'status'}>
      <AlertDescription>{children}</AlertDescription>
    </Alert>
  );
}
export function PageHeader({
  title,
  subtitle,
  onClose,
  onNavigate,
}: {
  title: string;
  subtitle?: string;
  onClose: () => void;
  onNavigate?: () => void;
}) {
  return (
    <header className="page-header">
      {onNavigate && (
        <IconButton
          quiet
          className="md:hidden"
          label="Toggle navigation"
          icon={PanelLeftOpen}
          onClick={onNavigate}
        />
      )}
      <div className="min-w-0 flex-1">
        <Typography as="h1">{title}</Typography>
        {subtitle && <p>{subtitle}</p>}
      </div>
      <IconButton label={`Close ${title}`} icon={X} onClick={onClose} />
    </header>
  );
}
export function FormSection({
  title,
  children,
  description,
}: {
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <section className="form-section">
      <div className="form-section-heading">
        <Typography as="h2">{title}</Typography>
        {description && <p>{description}</p>}
      </div>
      {children}
    </section>
  );
}
export function Tabs({
  tabs,
  value,
  onChange,
  children,
}: {
  tabs: { id: string; label: string }[];
  value: string;
  onChange: (id: string) => void;
  children: ReactNode;
}) {
  return (
    <RootTabs className="ui-tabs-root" value={value} onValueChange={onChange}>
      <TabsList variant="line">
        {tabs.map((t) => (
          <TabsTrigger key={t.id} value={t.id}>
            {t.label}
          </TabsTrigger>
        ))}
      </TabsList>
      <TabsContent className="ui-tab-panel" value={value}>
        {children}
      </TabsContent>
    </RootTabs>
  );
}
export type MenuItem = {
  label: string;
  icon?: LucideIcon;
  action: () => void;
  disabled?: boolean;
  danger?: boolean;
  checked?: boolean;
  items?: MenuItem[];
  separatorBefore?: boolean;
};

function ContextItems({ items }: { items: MenuItem[] }) {
  return items.map((item) => <ContextMenuGroupItem key={item.label} item={item} />);
}
function ContextMenuGroupItem({ item }: { item: MenuItem }) {
  return (
    <>
      {item.separatorBefore && <ContextMenuSeparator />}
      {item.items ? (
        <ContextMenuSub>
          <ContextMenuSubTrigger>{item.label}</ContextMenuSubTrigger>
          <ContextMenuSubContent>
            <ContextItems items={item.items} />
          </ContextMenuSubContent>
        </ContextMenuSub>
      ) : item.checked != null ? (
        <ContextMenuCheckboxItem
          checked={item.checked}
          disabled={item.disabled ?? false}
          onCheckedChange={item.action}
        >
          {item.label}
        </ContextMenuCheckboxItem>
      ) : (
        <ContextMenuItem
          disabled={item.disabled ?? false}
          variant={item.danger ? 'destructive' : 'default'}
          onSelect={item.action}
        >
          {item.icon && <item.icon aria-hidden="true" />}
          {item.label}
        </ContextMenuItem>
      )}
    </>
  );
}

export function ContextActions({
  label,
  items,
  children,
}: {
  label: string;
  items: MenuItem[];
  children: ReactNode;
}) {
  const keyboardTarget = useRef<HTMLElement | null>(null);
  const dragOwnsGesture = useRef(false);
  const hold = useRef<
    | {
        target: HTMLElement;
        pointerId: number;
        x: number;
        y: number;
        timer: number;
        opened: boolean;
        moved?: boolean;
        disarm?: () => void;
      }
    | undefined
  >(undefined);
  const holdDrag = useHoldDrag();
  const [open, setOpen] = useState(false);
  useEffect(
    () => () => {
      window.clearTimeout(hold.current?.timer);
      hold.current?.disarm?.();
    },
    [],
  );
  const finishDrag = () => setOpen(false);
  const openAt = (target: HTMLElement, x: number, y: number) =>
    target.dispatchEvent(
      new MouseEvent('contextmenu', {
        bubbles: true,
        cancelable: true,
        clientX: x,
        clientY: y,
      }),
    );
  function openHold() {
    const press = hold.current;
    if (!press || press.opened || !press.target.isConnected) return;
    press.opened = true;
    window.clearTimeout(press.timer);
    openAt(press.target, press.x, press.y);
    if (holdDrag)
      press.disarm = armHoldDrag(holdDrag, press.target, press, () => {
        dragOwnsGesture.current = true;
        setOpen(false);
      });
  }
  function releaseHold() {
    window.clearTimeout(hold.current?.timer);
  }
  function resetHold() {
    releaseHold();
    hold.current?.disarm?.();
    hold.current?.target.removeAttribute('data-stationary-press');
    hold.current = undefined;
  }
  return (
    <ContextMenu open={open} onOpenChange={(next) => setOpen(next && !dragOwnsGesture.current)}>
      <ContextMenuTrigger
        disabled={!items.length}
        data-context-label={label}
        asChild
        onPointerDown={(event) => {
          resetHold();
          keyboardTarget.current = null;
          dragOwnsGesture.current = false;
          if (
            items.length &&
            event.isPrimary &&
            (event.pointerType === 'touch' || event.pointerType === 'pen') &&
            event.button === 0
          ) {
            const target = event.currentTarget;
            target.setAttribute('data-stationary-press', '');
            hold.current = {
              target,
              pointerId: event.pointerId,
              x: event.clientX,
              y: event.clientY,
              timer: window.setTimeout(openHold, 450),
              opened: false,
            };
          }
          event.stopPropagation();
        }}
        onPointerMove={(event) => {
          const press = hold.current;
          if (press?.pointerId !== event.pointerId) return;
          if (Math.hypot(event.clientX - press.x, event.clientY - press.y) <= LIFT_SLOP) return;
          // Before the lift, movement scrolls; after it, movement drags.
          if (press.opened) {
            press.moved = true;
            press.target.removeAttribute('data-stationary-press');
          } else resetHold();
        }}
        onPointerUp={releaseHold}
        onPointerCancel={releaseHold}
        onClickCapture={(event) => {
          if (!hold.current?.opened) return;
          event.preventDefault();
          event.stopPropagation();
          resetHold();
        }}
        onDragStartCapture={(event) => {
          if (hold.current && !hold.current.moved) {
            // WebKit can start a native drag from a stationary touch.
            event.preventDefault();
            event.stopPropagation();
            openHold();
            return;
          }
          dragOwnsGesture.current = true;
          setOpen(false);
        }}
        onDragEndCapture={finishDrag}
        onDropCapture={finishDrag}
        onContextMenu={(event) => {
          event.stopPropagation();
          if (dragOwnsGesture.current) {
            event.preventDefault();
            return;
          }
          if (hold.current && event.nativeEvent.isTrusted) {
            if (hold.current.opened) event.preventDefault();
            hold.current.opened = true;
            releaseHold();
          }
        }}
        onKeyDown={(event) => {
          if (event.key !== 'ContextMenu' && !(event.shiftKey && event.key === 'F10')) return;
          event.preventDefault();
          event.stopPropagation();
          dragOwnsGesture.current = false;
          keyboardTarget.current = event.target instanceof HTMLElement ? event.target : null;
          const bounds = event.currentTarget.getBoundingClientRect();
          openAt(
            event.currentTarget,
            bounds.left + bounds.width / 2,
            bounds.top + bounds.height / 2,
          );
        }}
      >
        {children}
      </ContextMenuTrigger>
      <ContextMenuContent
        aria-label={label}
        collisionPadding={12}
        onCloseAutoFocus={(event) => {
          if (!keyboardTarget.current) return;
          event.preventDefault();
          keyboardTarget.current.focus();
          keyboardTarget.current = null;
        }}
      >
        <ContextItems items={items} />
      </ContextMenuContent>
    </ContextMenu>
  );
}
function Items({ items }: { items: MenuItem[] }) {
  if (!items.length) return <EmptyMenuItem />;
  return items.map((item) =>
    item.items ? (
      <DropdownMenuSub key={item.label}>
        <DropdownMenuSubTrigger>{item.label}</DropdownMenuSubTrigger>
        <DropdownMenuSubContent className="border-0">
          <Items items={item.items} />
        </DropdownMenuSubContent>
      </DropdownMenuSub>
    ) : item.checked != null ? (
      <DropdownMenuCheckboxItem
        key={item.label}
        checked={item.checked}
        disabled={item.disabled ?? false}
        onCheckedChange={item.action}
      >
        {item.label}
      </DropdownMenuCheckboxItem>
    ) : (
      <DropdownMenuItem
        key={item.label}
        disabled={item.disabled ?? false}
        variant={item.danger ? 'destructive' : 'default'}
        onSelect={item.action}
      >
        {item.icon && <item.icon aria-hidden="true" />}
        {item.label}
      </DropdownMenuItem>
    ),
  );
}
export function EmptyMenuItem() {
  return (
    <DropdownMenuItem disabled className="opacity-50">
      None
    </DropdownMenuItem>
  );
}
export function Menu({
  label,
  children,
  items,
  className = '',
  disabled = false,
  placement,
}: {
  label: string;
  children?: ReactNode;
  items: MenuItem[];
  className?: string;
  disabled?: boolean;
  placement: 'row-actions' | 'toolbar' | 'composer' | 'account';
}) {
  return (
    <span className={`menu-anchor ${className}`}>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant={placement === 'composer' ? 'secondary' : 'quiet'}
            className={
              placement === 'composer'
                ? 'rounded-full bg-foreground/5 text-muted-foreground hover:bg-foreground/10 hover:text-foreground'
                : undefined
            }
            size="icon-sm"
            aria-label={label}
            disabled={disabled}
          >
            {children ?? <MoreHorizontal />}
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent
          aria-label={label}
          align={placement === 'composer' || placement === 'account' ? 'start' : 'end'}
          side={placement === 'composer' || placement === 'account' ? 'top' : 'bottom'}
          data-placement={placement}
          className="border-0"
          collisionPadding={12}
        >
          <Items items={items} />
        </DropdownMenuContent>
      </DropdownMenu>
    </span>
  );
}
