import type { ComponentProps } from 'react';
import { cn } from '../lib/utils';

/**
 * A pebble's role, set as quiet text after its name: "Arlo · Team lead"
 * (DESIGN.md, Chat rows). The separator is drawn, so the text is the role alone.
 */
export function RoleLabel({ className, ...props }: ComponentProps<'span'>) {
  return (
    <span
      data-slot="role-label"
      className={cn('pc-role-label block min-w-0 max-w-full shrink truncate', className)}
      {...props}
    />
  );
}
