import { Inbox, type LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';

import { cn } from '@/lib/utils/cn';

interface EmptyStateProps {
  title: string;
  description?: string | undefined;
  icon?: LucideIcon;
  /** The next step the user can take. */
  action?: ReactNode;
  className?: string;
}

/** "Nothing here yet" inside a page or card: what it means and what to do next. */
export function EmptyState({
  title,
  description,
  icon: Icon = Inbox,
  action,
  className,
}: EmptyStateProps) {
  return (
    <div
      role="status"
      className={cn('flex flex-col items-center px-6 py-12 text-center', className)}
    >
      <Icon aria-hidden className="size-8 text-muted-foreground" />
      <p className="mt-4 font-medium">{title}</p>
      {description ? (
        <p className="mt-1.5 max-w-sm text-sm text-pretty text-muted-foreground">{description}</p>
      ) : null}
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}
