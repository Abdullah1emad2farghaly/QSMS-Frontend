import type { ReactNode } from 'react';

import { cn } from '@/lib/utils/cn';

/** Content column of a page inside the app shell: consistent width and gutters. */
export function PageContainer({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8', className)}>
      {children}
    </div>
  );
}

interface PageHeaderProps {
  title: string;
  description?: ReactNode;
  /** Primary actions, end-aligned on wide screens and below the title on phones. */
  actions?: ReactNode;
  /** Small context above the title, e.g. a status badge. */
  meta?: ReactNode;
}

/** The page's `h1` with its description and actions. One per page. */
export function PageHeader({ title, description, actions, meta }: PageHeaderProps) {
  return (
    <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0 space-y-2">
        {meta ? <div className="flex flex-wrap items-center gap-2">{meta}</div> : null}
        <h1 className="text-2xl leading-tight font-semibold tracking-tight text-balance [overflow-wrap:anywhere] sm:text-[1.75rem]">
          {title}
        </h1>
        {description ? (
          <p className="max-w-prose text-pretty text-muted-foreground">{description}</p>
        ) : null}
      </div>
      {actions ? <div className="flex flex-wrap gap-2 sm:shrink-0">{actions}</div> : null}
    </div>
  );
}
