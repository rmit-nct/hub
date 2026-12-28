import { cn } from '@ncthub/utils/format';
import type { ReactNode } from 'react';

const TONES = {
  info: 'border-border bg-card text-foreground',
  warn: 'border-[var(--nl-amber)]/60 bg-[var(--nl-warn-bg)] text-[var(--nl-warn)]',
  success:
    'border-[var(--nl-success)]/30 bg-[var(--nl-success-bg)] text-[var(--nl-success)]',
  danger: 'border-destructive/30 bg-destructive/5 text-destructive',
} as const;

interface Props {
  tone?: keyof typeof TONES;
  title?: string;
  children: ReactNode;
  className?: string;
  role?: 'status' | 'alert';
  'data-testid'?: string;
}

/** A bordered message block: status lines, warnings and notices. */
export function Notice({
  tone = 'info',
  title,
  children,
  className,
  ...rest
}: Props) {
  return (
    <div
      className={cn(
        'rounded-lg border px-4 py-3 text-sm',
        TONES[tone],
        className
      )}
      {...rest}
    >
      {title ? <p className="mb-0.5 font-semibold">{title}</p> : null}
      <div className="leading-relaxed">{children}</div>
    </div>
  );
}
