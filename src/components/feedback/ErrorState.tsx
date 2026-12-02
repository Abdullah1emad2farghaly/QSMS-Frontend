import { TriangleAlert, type LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';

import { cn } from '@/lib/utils/cn';

interface ErrorStateProps {
  title: string;
  description?: string;
  /** Recovery action(s), e.g. a reload button or a link home. */
  action?: ReactNode;
  icon?: LucideIcon;
  /**
   * `true` (default): fills the viewport and is the page's `h1` (route errors).
   * `false`: sits inside a page of the app shell, below its own heading.
   */
  fullScreen?: boolean;
}

/** Error (or blocked) message. Presentational only: callers supply text and actions. */
export function ErrorState({
  title,
  description,
  action,
  icon: Icon = TriangleAlert,
  fullScreen = true,
}: ErrorStateProps) {
  const Heading = fullScreen ? 'h1' : 'h2';

  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center gap-4 p-6 text-center',
        fullScreen ? 'min-h-dvh' : 'py-16',
      )}
    >
      <Icon aria-hidden className="size-10 text-muted-foreground" />
      <div className="max-w-md space-y-2">
        <Heading className="text-xl font-semibold text-balance">{title}</Heading>
        {description ? <p className="text-pretty text-muted-foreground">{description}</p> : null}
      </div>
      {action ? (
        <div className="flex flex-wrap items-center justify-center gap-3">{action}</div>
      ) : null}
    </div>
  );
}
