import type { ReactNode } from 'react';
import { ChevronRight } from 'lucide-react';
import { Item, ItemContent, ItemTitle, ItemDescription, ItemMedia } from '../components/ui/item';

/**
 * The chat header pill (design/components/5-surfaces.md#chat-header): a floating
 * glass pill with the avatar and "Name · Role" that opens the details panel.
 * Its accessible name is its visible text plus the action, so voice control
 * users can say what they see.
 */
export function ConversationIdentity({
  title,
  description,
  media,
  expanded,
  disabled,
  onClick,
}: {
  title: string;
  description?: string | undefined;
  media?: ReactNode;
  expanded: boolean;
  disabled: boolean;
  onClick: () => void;
}) {
  return (
    <Item asChild variant="pill" size="pill" className="pc-chat-identity chat-title">
      <button
        type="button"
        aria-expanded={expanded}
        aria-controls="pebble-details"
        disabled={disabled}
        onClick={onClick}
      >
        {media && <ItemMedia className="self-center! translate-y-0!">{media}</ItemMedia>}
        <ItemContent className="flex-row items-baseline gap-1.5 whitespace-nowrap">
          <ItemTitle className="min-w-0 shrink">
            <h1 className="truncate text-[length:var(--text-ui)] font-medium">{title}</h1>
          </ItemTitle>
          {description && (
            <ItemDescription className="line-clamp-none min-w-0 truncate text-[length:var(--text-meta)]">
              <span aria-hidden>· </span>
              {description}
            </ItemDescription>
          )}
        </ItemContent>
        <span className="sr-only">{expanded ? 'Hide details' : 'Show details'}</span>
        <ChevronRight className={`pc-details-chevron ${expanded ? 'is-open' : ''}`} aria-hidden />
      </button>
    </Item>
  );
}
