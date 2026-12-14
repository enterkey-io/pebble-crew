import type { ComponentType, ReactNode } from 'react';
import { ChevronRight } from 'lucide-react';
import { cn } from '../lib/utils';

/**
 * The settings-style list (DESIGN.md, Grouped list): a rounded group of rows
 * separated by hairlines, with an optional label above and footnote below.
 */
export function GroupedList({
  label,
  footnote,
  children,
  className,
  level = 3,
}: {
  label?: string;
  footnote?: ReactNode;
  children: ReactNode;
  className?: string;
  /** The label's heading level, one below the page's own title. */
  level?: 2 | 3;
}) {
  const Heading = level === 2 ? 'h2' : 'h3';
  return (
    <section className={cn('pc-group', className)} aria-label={label}>
      {label && <Heading className="pc-group-label">{label}</Heading>}
      <div className="pc-group-rows">{children}</div>
      {footnote && <p className="pc-group-footnote">{footnote}</p>}
    </section>
  );
}

/**
 * One grouped-list row. With `onClick` it is a button that shows a chevron;
 * otherwise `control` (a switch or a status) sits on the right.
 */
export function GroupedRow({
  icon: Icon,
  title,
  description,
  value,
  control,
  danger = false,
  onClick,
  rowId,
}: {
  icon?: ComponentType<{ className?: string }>;
  title: ReactNode;
  description?: ReactNode;
  value?: ReactNode;
  control?: ReactNode;
  danger?: boolean;
  onClick?: () => void;
  /** Names the row so its page can hand focus back to it. */
  rowId?: string;
}) {
  const body = (
    <>
      {Icon && <Icon className="pc-group-icon" aria-hidden="true" />}
      <span className="pc-group-text">
        <span className="pc-group-title">{title}</span>
        {description && <span className="pc-group-description">{description}</span>}
      </span>
      {value !== undefined && value !== null && <span className="pc-group-value">{value}</span>}
      {control}
      {onClick && <ChevronRight className="pc-group-chevron" aria-hidden="true" />}
    </>
  );
  return onClick ? (
    <button
      type="button"
      className="pc-group-row"
      data-row-id={rowId}
      data-danger={danger || undefined}
      onClick={onClick}
    >
      {body}
    </button>
  ) : (
    <div className="pc-group-row" data-danger={danger || undefined}>
      {body}
    </div>
  );
}

/** Free content inside a group, such as a form or a photo picker, padded like a row. */
export function GroupedContent({ children }: { children: ReactNode }) {
  return <div className="pc-group-content">{children}</div>;
}
