import * as React from 'react';
import { cn } from 'cn';
import { XIcon } from 'lucide-react';
import { Dialog as DialogPrimitive } from 'radix-ui';

import { Button } from '@/components/ui/button';
import { useSheetDrag } from '@/ui/sheet-drag';

function Dialog({ ...props }: React.ComponentProps<typeof DialogPrimitive.Root>) {
  return <DialogPrimitive.Root data-slot="dialog" {...props} />;
}

function DialogTrigger({ ...props }: React.ComponentProps<typeof DialogPrimitive.Trigger>) {
  return <DialogPrimitive.Trigger data-slot="dialog-trigger" {...props} />;
}

function DialogPortal({ ...props }: React.ComponentProps<typeof DialogPrimitive.Portal>) {
  return <DialogPrimitive.Portal data-slot="dialog-portal" {...props} />;
}

function DialogClose({ ...props }: React.ComponentProps<typeof DialogPrimitive.Close>) {
  return <DialogPrimitive.Close data-slot="dialog-close" {...props} />;
}

function DialogOverlay({
  className,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Overlay>) {
  return (
    <DialogPrimitive.Overlay
      data-slot="dialog-overlay"
      className={cn(
        'fixed inset-0 z-50 bg-black/45 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:animate-in data-[state=open]:fade-in-0',
        className,
      )}
      {...props}
    />
  );
}

function DialogContent({
  className,
  children,
  showCloseButton = true,
  variant = 'default',
  size = 'default',
  ref,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Content> & {
  showCloseButton?: boolean;
  variant?: 'default' | 'image';
  /** palette: the ⌘K palette on desktop, a full-screen sheet on a phone. */
  size?: 'default' | 'editor' | 'content' | 'palette';
}) {
  // The content mounts only while open, so the drag follows the element itself.
  const [sheet, setSheet] = React.useState<HTMLDivElement | null>(null);
  useSheetDrag(sheet, '[data-slot="dialog-grabber"]');
  // Keep the caller's ref working alongside the sheet's own.
  const attach = React.useCallback(
    (node: HTMLDivElement | null) => {
      setSheet(node);
      if (typeof ref === 'function') ref(node);
      else if (ref) ref.current = node;
    },
    [ref],
  );
  return (
    <DialogPortal data-slot="dialog-portal">
      <DialogOverlay className={variant === 'image' ? 'bg-black' : undefined} />
      <DialogPrimitive.Content
        ref={attach}
        data-slot="dialog-content"
        data-variant={variant}
        className={cn(
          size === 'palette'
            ? // Its own frame: a top-anchored palette on desktop, a full-screen sheet on a phone.
              'fixed top-[max(24px,12dvh)] left-[50%] z-50 flex max-h-[min(640px,calc(100dvh-max(48px,24dvh)))] w-[720px] max-w-[calc(100vw-32px)] translate-x-[-50%] flex-col gap-0 overflow-hidden rounded-[18px] border-0 bg-card p-0 shadow-[0_24px_90px_#0009] duration-[var(--motion-overlay)] outline-none data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:animate-in data-[state=open]:fade-in-0 max-md:top-[var(--app-viewport-top,0px)] max-md:left-0 max-md:h-[var(--app-viewport-height,100dvh)] max-md:max-h-none max-md:w-screen max-md:max-w-none max-md:translate-x-0 max-md:rounded-none max-md:bg-background max-md:shadow-none'
            : variant === 'image'
              ? 'fixed inset-x-0 top-[var(--app-viewport-top,0px)] z-50 flex h-[var(--app-viewport-height,100dvh)] w-screen flex-col overflow-hidden border-0 bg-transparent p-0 text-white shadow-none duration-[var(--motion-overlay)] outline-none data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:animate-in data-[state=open]:fade-in-0'
              : 'fixed top-[50%] left-[50%] z-50 grid w-full max-w-[calc(100%-2rem)] translate-x-[-50%] translate-y-[-50%] gap-4 rounded-[18px] border-0 bg-card p-6 shadow-[0_24px_90px_#0009] duration-[var(--motion-overlay)] outline-none data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:slide-out-to-top-2 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:slide-in-from-top-2 sm:max-w-lg max-md:top-[var(--app-usable-center)] max-md:max-h-[calc(var(--app-usable-height)-24px)] any-pointer-coarse:top-[var(--app-usable-center)] any-pointer-coarse:max-h-[calc(var(--app-usable-height)-24px)]',
          size === 'editor' &&
            'flex h-[min(640px,calc(100dvh-48px))] w-[640px] max-w-[calc(100vw-32px)] flex-col gap-0 overflow-clip p-0 sm:max-w-[640px] max-md:h-[calc(var(--app-usable-height)-32px)] any-pointer-coarse:h-[calc(var(--app-usable-height)-32px)]',
          size === 'content' &&
            'top-[max(24px,8dvh)] translate-y-0 max-md:top-[calc(var(--app-usable-top)+16px)] any-pointer-coarse:top-[calc(var(--app-usable-top)+16px)] flex h-auto max-h-[calc(var(--app-viewport-height,100dvh)-max(48px,16dvh))] max-md:max-h-[calc(var(--app-usable-height)-32px)] any-pointer-coarse:max-h-[calc(var(--app-usable-height)-32px)] w-[560px] max-w-[calc(100vw-32px)] flex-col overflow-hidden sm:max-w-[560px]',
          className,
        )}
        {...props}
      >
        {variant !== 'image' && size !== 'palette' && (
          // Touch only: the grabber drags the sheet down to dismiss it.
          <div
            data-slot="dialog-grabber"
            aria-hidden="true"
            className="absolute inset-x-12 top-0 z-10 hidden h-7 touch-none any-pointer-coarse:block before:absolute before:top-2 before:left-1/2 before:h-1 before:w-9 before:-translate-x-1/2 before:rounded-full before:bg-muted-foreground/40"
          />
        )}
        {children}
        {showCloseButton && (
          <DialogPrimitive.Close
            data-slot="dialog-close"
            className="absolute top-2 right-2 flex size-11 items-center justify-center rounded-md opacity-70 ring-offset-background transition-opacity duration-[var(--motion-hover)] hover:opacity-100 focus:ring-2 focus:ring-ring focus:ring-offset-2 focus:outline-hidden disabled:pointer-events-none data-[state=open]:bg-accent data-[state=open]:text-muted-foreground [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4"
          >
            <XIcon />
            <span className="sr-only">Close</span>
          </DialogPrimitive.Close>
        )}
      </DialogPrimitive.Content>
    </DialogPortal>
  );
}

function DialogHeader({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="dialog-header"
      className={cn('flex flex-col gap-2 text-center sm:text-left', className)}
      {...props}
    />
  );
}

function DialogFooter({
  className,
  showCloseButton = false,
  children,
  ...props
}: React.ComponentProps<'div'> & {
  showCloseButton?: boolean;
}) {
  return (
    <div
      data-slot="dialog-footer"
      className={cn('flex flex-wrap items-center justify-end gap-2', className)}
      {...props}
    >
      {children}
      {showCloseButton && (
        <DialogPrimitive.Close asChild>
          <Button variant="outline">Close</Button>
        </DialogPrimitive.Close>
      )}
    </div>
  );
}

function DialogTitle({ className, ...props }: React.ComponentProps<typeof DialogPrimitive.Title>) {
  return (
    <DialogPrimitive.Title
      data-slot="dialog-title"
      className={cn('text-lg leading-none font-semibold', className)}
      {...props}
    />
  );
}

function DialogDescription({
  className,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Description>) {
  return (
    <DialogPrimitive.Description
      data-slot="dialog-description"
      className={cn('text-sm text-muted-foreground', className)}
      {...props}
    />
  );
}

export {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogOverlay,
  DialogPortal,
  DialogTitle,
  DialogTrigger,
};
