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
    <Item
      asChild
      variant="pill"
      size="pill"
      className="pc-chat-identity chat-title max-md:min-h-11"
    >
      <button
        type="button"
        aria-expanded={expanded}
        aria-controls="pebble-details"
        disabled={disabled}
        onClick={onClick}
      >
        {media && <ItemMedia className="self-center! translate-y-0!">{media}</ItemMedia>}
        {/* One line: the name keeps its full width and the role truncates at the end. */}
        <ItemContent className="min-w-0 flex-row items-baseline gap-1.5 whitespace-nowrap">
          <ItemTitle className="max-w-full shrink-0">
            <h1 className="truncate text-[length:var(--text-ui)] font-medium">{title}</h1>
          </ItemTitle>
          {description && (
            <ItemDescription className="line-clamp-none min-w-0 flex-1 truncate text-[length:var(--text-ui)] text-foreground">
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
