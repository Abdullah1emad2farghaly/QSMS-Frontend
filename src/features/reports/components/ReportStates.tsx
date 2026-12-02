import type { TFunction } from 'i18next';
import { Info, RotateCw } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { Alert, Button, Skeleton } from '@/components/ui';
import { getErrorMessage } from '@/lib/api';
import { hasErrorCode } from '@/lib/axios';

const PERIOD_CODES = [
  'INVALID_REPORT_PERIOD',
  'REPORT_CUSTOM_DATES_REQUIRED',
  'REPORT_PERIOD_DATES_NOT_ALLOWED',
  'INVALID_REPORT_DATE',
  'REPORT_PERIOD_START_AFTER_END',
];

/** A clearer sentence for the report codes the API documents; null for anything else. */
export function reportErrorMessage(error: unknown, t: TFunction<'reports'>): string | null {
  if (hasErrorCode(error, 'REPORT_SCOPE_FORBIDDEN')) return t('errors.scope');
  if (hasErrorCode(error, 'REPORT_NOT_ALLOWED')) return t('errors.notAllowed');
  if (hasErrorCode(error, ...PERIOD_CODES)) return t('errors.period');
  return null;
}

/** A report that could not be produced: never shown as an empty report or zeros. */
export function ReportError({
  error,
  onRetry,
  retrying,
}: {
  error: unknown;
  onRetry: () => void;
  retrying: boolean;
}) {
  const { t } = useTranslation('reports');
  return (
    <Alert
      tone="danger"
      title={t('errors.title')}
      action={
        <Button variant="secondary" size="sm" loading={retrying} onClick={onRetry}>
          {retrying ? null : <RotateCw aria-hidden className="size-3.5" />}
          {t('actions.retry', { ns: 'common' })}
        </Button>
      }
    >
      {reportErrorMessage(error, t) ?? getErrorMessage(error)}
    </Alert>
  );
}

export function ReportSkeleton() {
  const { t } = useTranslation('reports');
  return (
    <div role="status" className="space-y-5">
      <span className="sr-only">{t('loading')}</span>
      <Skeleton className="h-24 rounded-2xl" />
      <Skeleton className="h-64 rounded-2xl" />
    </div>
  );
}

/** Why there is no report yet (dates to complete, a subject to choose). Nothing is requested meanwhile. */
export function ReportHint({ message }: { message: string }) {
  return (
    <div
      role="status"
      className="flex items-center gap-3 rounded-2xl border border-dashed border-border px-5 py-8 text-sm text-muted-foreground"
    >
      <Info aria-hidden className="size-5 shrink-0" />
      {message}
    </div>
  );
}
