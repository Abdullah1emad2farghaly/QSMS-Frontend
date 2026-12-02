import { cn } from '@/lib/utils/cn';

export type StatusTone = 'success' | 'warning' | 'danger' | 'neutral' | 'info';

const TONES: Record<StatusTone, { badge: string; dot: string }> = {
  success: { badge: 'bg-success-soft text-success', dot: 'bg-success' },
  warning: { badge: 'bg-warning-soft text-warning', dot: 'bg-warning' },
  danger: { badge: 'bg-destructive-soft text-destructive', dot: 'bg-destructive' },
  info: { badge: 'bg-primary-soft text-primary', dot: 'bg-primary' },
  neutral: { badge: 'bg-muted text-muted-foreground', dot: 'bg-muted-foreground' },
};

interface StatusBadgeProps {
  tone: StatusTone;
  /** Already translated status label (colour is never the only signal). */
  label: string;
  className?: string;
}

/**
 * Status pill with a dot. Each feature maps its API statuses to a tone,
 * e.g. ACTIVE → success, PENDING → warning, REJECTED → danger.
 */
export function StatusBadge({ tone, label, className }: StatusBadgeProps) {
  const { badge, dot } = TONES[tone];
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap',
        badge,
        className,
      )}
    >
      <span aria-hidden className={cn('size-1.5 rounded-full', dot)} />
      {label}
    </span>
  );
}
