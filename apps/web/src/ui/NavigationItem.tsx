import type { ComponentProps, ReactNode } from 'react';
import { cn } from '../lib/utils';
import { StatusDot } from './StatusDot';
import { RoleLabel } from './RoleLabel';
import {
  Item,
  ItemMedia,
  ItemContent,
  ItemTitle,
  ItemDescription,
  ItemActions,
} from '../components/ui/item';

export function NavigationItem({
  media,
  title,
  label,
  description,
  action,
  meta,
  unread = false,
  className,
  density = 'normal',
  ...props
}: Omit<ComponentProps<'button'>, 'title'> & {
  density?: 'normal' | 'compact';
  media?: ReactNode;
  title: string;
  label?: string;
  description?: ReactNode;
  action?: ReactNode;
  /** Quiet text at the end of the title line, such as the last message time. */
  meta?: ReactNode;
  /** A blue dot at the end of the preview line, like the iOS reference. */
  unread?: boolean;
}) {
  return (
    <Item
      asChild
      size="xs"
      className={cn(
        'min-w-0 flex-nowrap gap-2.5 rounded-lg text-left hover:bg-muted/50 disabled:pointer-events-none disabled:opacity-50',
        density === 'compact' ? 'min-h-11 py-1' : 'min-h-13 max-md:min-h-18',
        className,
      )}
    >
      <button type="button" {...props}>
        {media && (
          <ItemMedia className="group-has-data-[slot=item-description]/item:translate-y-0 group-has-data-[slot=item-description]/item:self-center">
            {media}
          </ItemMedia>
        )}
        <ItemContent className="gap-1">
          <ItemTitle className="pc-list-title w-full min-w-0 justify-between gap-2 text-[length:var(--text-list-title)] leading-[1.3]">
            <span className="pc-list-name">
              <strong className="min-w-0 max-w-full shrink-0 truncate font-medium">{title}</strong>{' '}
              {label && <RoleLabel>{label}</RoleLabel>}
            </span>
            {meta && <span className="pc-list-time">{meta}</span>}
          </ItemTitle>{' '}
          {(description || unread) && (
            <span className="pc-list-preview-line">
              {description && (
                <ItemDescription className="pc-list-preview line-clamp-1 text-[length:var(--text-list-preview)] group-data-[size=xs]/item:text-[length:var(--text-list-preview)]">
                  {description}
                </ItemDescription>
              )}
              {unread && <StatusDot kind="unread" />}
            </span>
          )}
        </ItemContent>
        {action && (
          <ItemActions className="text-muted-foreground [&>svg]:size-4">{action}</ItemActions>
        )}
      </button>
    </Item>
  );
}
