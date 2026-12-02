import { CircleAlert, CircleCheck, Info, TriangleAlert, type LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';

import { cn } from '@/lib/utils/cn';

const TONES: Record<AlertTone, { icon: LucideIcon; className: string }> = {
  info: {
    icon: Info,
    className: 'border-primary/25 bg-primary-soft/70 text-foreground [&_svg]:text-primary',
  },
  success: {
    icon: CircleCheck,
    className: 'border-success/30 bg-success-soft text-foreground [&_svg]:text-success',
  },
  warning: {
    icon: TriangleAlert,
    className: 'border-warning/35 bg-warning-soft text-foreground [&_svg]:text-warning',
  },
  danger: {
    icon: CircleAlert,
    className: 'border-destructive/30 bg-destructive-soft text-foreground [&_svg]:text-destructive',
  },
};

export type AlertTone = 'info' | 'success' | 'warning' | 'danger';

interface AlertProps {
  tone?: AlertTone;
  title?: ReactNode;
  children?: ReactNode;
  action?: ReactNode;
  className?: string;
}

/** Inline message. `danger` and `warning` are announced immediately to screen readers. */
export function Alert({ tone = 'info', title, children, action, className }: AlertProps) {
  const { icon: Icon, className: toneClassName } = TONES[tone];
  const urgent = tone === 'danger' || tone === 'warning';

  return (
    <div
      role={urgent ? 'alert' : 'status'}
      className={cn('flex gap-3 rounded-lg border px-4 py-3 text-sm', toneClassName, className)}
    >
      <Icon aria-hidden className="mt-0.5 size-[1.125rem] shrink-0" />
      <div className="min-w-0 flex-1 space-y-1">
        {title ? <p className="font-semibold">{title}</p> : null}
        {children ? <div className="text-foreground/85">{children}</div> : null}
        {action ? <div className="pt-1.5">{action}</div> : null}
      </div>
    </div>
  );
}
