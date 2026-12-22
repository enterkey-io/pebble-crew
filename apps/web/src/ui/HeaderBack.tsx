import { ChevronLeft } from 'lucide-react';
import { Button } from '../components/ui/button';
import { cn } from '../lib/utils';

/**
 * The phone chat header's way back to the chat list (DESIGN.md, Chat header):
 * a round glass button that widens into a pill to show how many other chats
 * are unread, so you know before you go back.
 */
export function HeaderBack({
  label,
  unread,
  className = '',
  onClick,
}: {
  label: string;
  unread: number;
  className?: string;
  onClick: () => void;
}) {
  return (
    <Button
      type="button"
      variant="glass"
      size="icon-float"
      // Utilities, not product CSS: they must win over the round size's fixed width.
      className={cn(
        'pc-header-back',
        unread > 0 && 'w-auto max-md:w-auto gap-0.5 pr-3 pl-2',
        className,
      )}
      // The count is drawn from this attribute: it's announced through
      // aria-description, so the visible digits stay out of the button's name.
      data-unread={unread > 0 ? (unread > 99 ? '99+' : String(unread)) : undefined}
      aria-label={label}
      aria-description={
        unread > 0 ? `${unread} unread ${unread === 1 ? 'chat' : 'chats'}` : undefined
      }
      onClick={onClick}
    >
      <ChevronLeft className="size-6" aria-hidden="true" />
    </Button>
  );
}
