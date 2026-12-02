import { CircleCheck, Hourglass, type LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';

import { cn } from '@/lib/utils/cn';

interface SubmissionResultProps {
  tone: 'success' | 'pending';
  title: string;
  description: ReactNode;
  /** Reference rows (code, status…). */
  details: { label: string; value: ReactNode }[];
  actions: ReactNode;
}

const ICONS: Record<SubmissionResultProps['tone'], LucideIcon> = {
  success: CircleCheck,
  pending: Hourglass,
};

/** Outcome screen after a public submission. Focus lands on the title. */
export function SubmissionResult({
  tone,
  title,
  description,
  details,
  actions,
}: SubmissionResultProps) {
  const Icon = ICONS[tone];

  return (
    <div className="animate-step-in">
      <span
        className={cn(
          'mb-6 flex size-14 items-center justify-center rounded-2xl',
          tone === 'success' ? 'bg-success-soft text-success' : 'bg-warning-soft text-warning',
        )}
      >
        <Icon aria-hidden className="size-7" />
      </span>
      <h1
        tabIndex={-1}
        ref={(node) => node?.focus()}
        className="text-[1.75rem] leading-tight font-semibold tracking-tight text-balance outline-none"
      >
        {title}
      </h1>
      <div className="mt-3 max-w-prose text-pretty text-muted-foreground">{description}</div>

      <dl className="mt-8 divide-y divide-border rounded-xl border border-border bg-surface">
        {details.map((detail) => (
          <div key={detail.label} className="flex items-center justify-between gap-4 px-4 py-3">
            <dt className="text-sm text-muted-foreground">{detail.label}</dt>
            <dd className="text-sm font-medium">{detail.value}</dd>
          </div>
        ))}
      </dl>

      <div className="mt-8 flex flex-col gap-3 sm:flex-row">{actions}</div>
    </div>
  );
}
