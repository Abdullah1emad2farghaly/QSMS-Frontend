import { RotateCw } from 'lucide-react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import { Alert, Button } from '@/components/ui';
import { getErrorMessage } from '@/lib/api';
import { cn } from '@/lib/utils/cn';

interface DashboardPanelProps {
  /** Id of the panel's `h2`, which labels the section. */
  headingId: string;
  title: string;
  description?: string;
  /** End-aligned header content, e.g. a count. */
  aside?: ReactNode;
  /** True while a background refetch runs over data already on screen. */
  busy?: boolean;
  footer?: ReactNode;
  children: ReactNode;
  className?: string;
}

/** One dashboard section: a titled surface that loads and fails on its own. */
export function DashboardPanel({
  headingId,
  title,
  description,
  aside,
  busy,
  footer,
  children,
  className,
}: DashboardPanelProps) {
  return (
    <section
      aria-labelledby={headingId}
      aria-busy={busy || undefined}
      className={cn(
        'flex min-w-0 flex-col rounded-2xl border border-border bg-surface shadow-card',
        className,
      )}
    >
      <header className="flex items-start justify-between gap-4 px-5 pt-5">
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
      <div className="flex-1 px-5 pt-4 pb-5">{children}</div>
      {footer ? (
        <div className="border-t border-border px-5 py-3 text-sm text-muted-foreground">
          {footer}
        </div>
      ) : null}
    </section>
  );
}

/** A section's failure, in place of its data (never replaced by zeros), with a retry. */
export function PanelError({
  error,
  onRetry,
  retrying,
}: {
  error: unknown;
  onRetry: () => void;
  retrying: boolean;
}) {
  const { t } = useTranslation('organization');
  return (
    <Alert
      tone="danger"
      title={t('dashboard.sectionError')}
      action={
        <Button variant="secondary" size="sm" onClick={onRetry} loading={retrying}>
          {retrying ? null : <RotateCw aria-hidden className="size-3.5" />}
          {t('actions.retry', { ns: 'common' })}
        </Button>
      }
    >
      {getErrorMessage(error)}
    </Alert>
  );
}
