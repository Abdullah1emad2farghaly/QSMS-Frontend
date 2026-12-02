import type { ReactNode } from 'react';

import { cn } from '@/lib/utils/cn';

interface DetailSectionProps {
  headingId: string;
  title: string;
  description?: string;
  /** End-aligned header content, e.g. an action. */
  aside?: ReactNode;
  children: ReactNode;
  className?: string;
}

/** A titled surface of a details page, labelled by its heading. */
export function DetailSection({
  headingId,
  title,
  description,
  aside,
  children,
  className,
}: DetailSectionProps) {
  return (
    <section
      aria-labelledby={headingId}
      className={cn('min-w-0 rounded-2xl border border-border bg-surface shadow-card', className)}
    >
      <header className="flex flex-wrap items-start justify-between gap-3 border-b border-border px-5 py-4">
        <div className="min-w-0 space-y-1">
          <h2 id={headingId} className="text-base font-semibold">
            {title}
          </h2>
          {description ? (
            <p className="text-sm text-pretty text-muted-foreground">{description}</p>
          ) : null}
        </div>
        {aside ? <div className="shrink-0">{aside}</div> : null}
      </header>
      {children}
    </section>
  );
}

/** One label/value row of a details list (`<dl>`). */
export function DetailRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid gap-1 px-5 py-3.5 sm:grid-cols-[11rem_1fr] sm:gap-6">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="min-w-0 text-sm font-medium break-words">{children}</dd>
    </div>
  );
}
