import { useEffect, useState } from 'react';
import { Check, Share } from 'lucide-react';
import { IconButton } from '../components/ui/icon-button';
import { shareLink } from './share-link';

/**
 * A round glass Share control for floating headers (DESIGN.md, Pebble details).
 * It opens the system share sheet, or copies the link and shows a check.
 */
export function ShareLinkButton({
  label,
  title,
  url,
}: {
  label: string;
  title: string;
  url: string;
}) {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), 1500);
    return () => window.clearTimeout(timer);
  }, [copied]);
  return (
    <IconButton
      variant="glass"
      size="icon-float"
      label={copied ? 'Link copied' : label}
      icon={copied ? Check : Share}
      glyphSize="navigation"
      onClick={() =>
        void shareLink(title, url)
          .then((outcome) => setCopied(outcome === 'copied'))
          .catch(() => undefined)
      }
    />
  );
}
