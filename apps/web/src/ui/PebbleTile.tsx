import type { ComponentProps, ReactNode } from 'react';
import { Button } from '../components/ui/button';
import { RoleLabel } from './RoleLabel';

export function PebbleTile({
  avatar,
  name,
  title,
  children,
  ...props
}: Omit<ComponentProps<typeof Button>, 'children' | 'title' | 'variant' | 'size' | 'className'> & {
  avatar: ReactNode;
  name: string;
  title: string;
  children?: ReactNode;
}) {
  return (
    <Button
      {...props}
      variant="ghost"
      className="pc-pin-open [&_.avatar-shape]:h-15 [&_.agent-avatar]:w-14 max-md:[&_.avatar-shape]:h-24 max-md:[&_.agent-avatar]:w-22 grid h-full w-full min-w-0 grid-cols-[minmax(0,1fr)] grid-rows-[60px_auto] max-md:grid-rows-[96px_auto] content-start items-center justify-items-center gap-2 rounded-lg px-2 py-2 text-foreground hover:bg-transparent dark:hover:bg-transparent"
    >
      {avatar}
      <span className="pc-pin-caption">
        <strong className="shrink-0 truncate font-normal">{name}</strong>{' '}
        {title && (
          <RoleLabel aria-hidden="true" className="pc-pin-title">
            {title}
          </RoleLabel>
        )}
      </span>
      {children}
    </Button>
  );
}
