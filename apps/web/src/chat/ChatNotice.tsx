import type { ReactNode } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { CircleAlert, Info, X } from 'lucide-react';
import { Alert, AlertDescription } from '../components/ui/alert';
import { IconButton } from '../components/ui/icon-button';
import { useTransitions } from '../ui/motion';

/**
 * Chat notices (design/components/5-surfaces.md#toasts) float under the header
 * pill, above the top fade, so they never sit under the pill or its buttons.
 * An error interrupts (role=alert, dismissable); a quiet notice only reports
 * something the app is already retrying (role=status).
 */
export function ChatNotices({ children }: { children: ReactNode }) {
  return (
    <div className="pc-chat-notices">
      <AnimatePresence initial={false}>{children}</AnimatePresence>
    </div>
  );
}

export function ChatNotice({
  tone,
  children,
  actions,
  onDismiss,
}: {
  tone: 'error' | 'quiet';
  children: ReactNode;
  actions?: ReactNode;
  onDismiss?: () => void;
}) {
  const t = useTransitions();
  const Icon = tone === 'error' ? CircleAlert : Info;
  return (
    <motion.div
      layout={!t.reduced}
      initial={t.reduced ? false : { opacity: 0, y: -8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={t.spring('smooth')}
    >
      <Alert
        variant="notice"
        role={tone === 'error' ? 'alert' : 'status'}
        data-tone={tone}
        className={tone === 'error' ? 'banner pc-chat-notice' : 'pc-chat-notice'}
      >
        <Icon aria-hidden />
        <AlertDescription
          className={
            tone === 'error'
              ? 'text-foreground'
              : 'text-[length:var(--text-meta)] text-muted-foreground'
          }
        >
          <p>{children}</p>
          {actions && <span className="pc-chat-notice-actions">{actions}</span>}
        </AlertDescription>
        {onDismiss && <IconButton quiet label="Dismiss error" icon={X} onClick={onDismiss} />}
      </Alert>
    </motion.div>
  );
}
