import type { UseQueryResult } from '@tanstack/react-query';
import { RotateCw } from 'lucide-react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import { Alert, Button } from '@/components/ui';
import { ReportHint, ReportSkeleton } from '@/features/reports';

import { schoolReportError } from '../utils/report-errors';

/** A report that could not be produced: never shown as an empty report or zeros. */
export function SchoolReportError({
  report,
}: {
  report: Pick<UseQueryResult<unknown>, 'error' | 'isFetching' | 'refetch'>;
}) {
  const { t } = useTranslation('schoolReports');
  return (
    <Alert
      tone="danger"
      title={t('errors.title')}
      action={
        <Button
          variant="secondary"
          size="sm"
          loading={report.isFetching}
          onClick={() => void report.refetch()}
        >
          {report.isFetching ? null : <RotateCw aria-hidden className="size-3.5" />}
          {t('actions.retry', { ns: 'common' })}
        </Button>
      }
    >
      {schoolReportError(report.error, t)}
    </Alert>
  );
}

/**
 * The states of one report: why there is none yet (nothing is requested),
 * an error, loading, then the report itself, dimmed while another page or
 * filter replaces it.
 */
export function ReportResult<TData>({
  hint,
  report,
  children,
}: {
  /** Set while the report cannot be requested (dates to complete, a subject to choose). */
  hint: string | null;
  report: UseQueryResult<TData>;
  children: (data: TData) => ReactNode;
}) {
  if (hint !== null) return <ReportHint message={hint} />;
  if (report.isError && report.data === undefined) return <SchoolReportError report={report} />;
  if (report.data === undefined) return <ReportSkeleton />;
  return (
    <div className="space-y-6" aria-busy={report.isPlaceholderData || undefined}>
      {children(report.data)}
    </div>
  );
}
