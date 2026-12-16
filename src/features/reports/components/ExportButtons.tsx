import { FileDown, FileSpreadsheet } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/ui';
import { getErrorMessage } from '@/lib/api';
import { toast } from '@/stores/toast.store';

import { useReportExport } from '../hooks/useReports';
import type { ExportFormat, FileReportKind } from '../types/report-kinds';
import { reportErrorMessage } from './ReportStates';

interface ExportButtonsProps {
  kind: FileReportKind;
  /** The query of the report on screen: the file is the same report, complete. */
  query: Record<string, string>;
  /** False until the filters are valid (and the subject of a detailed report chosen). */
  ready: boolean;
}

/** `GET /reports/{kind}/csv` and `/xlsx` with the displayed report's filters. */
export function ExportButtons({ kind, query, ready }: ExportButtonsProps) {
  const { t } = useTranslation('reports');
  const exporting = useReportExport(kind);
  const running = exporting.isPending ? (exporting.variables?.format ?? null) : null;

  const run = (format: ExportFormat) => {
    if (exporting.isPending) return;
    exporting.mutate(
      { format, query },
      {
        onError: (error) =>
          toast.danger(t('export.failed'), reportErrorMessage(error, t) ?? getErrorMessage(error)),
      },
    );
  };

  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label={t('export.label')}>
      <Button
        variant="secondary"
        size="sm"
        disabled={!ready || (exporting.isPending && running !== 'csv')}
        loading={running === 'csv'}
        onClick={() => run('csv')}
      >
        {running === 'csv' ? null : <FileDown aria-hidden className="size-3.5" />}
        {t('export.csv')}
      </Button>
      <Button
        variant="secondary"
        size="sm"
        disabled={!ready || (exporting.isPending && running !== 'xlsx')}
        loading={running === 'xlsx'}
        onClick={() => run('xlsx')}
      >
        {running === 'xlsx' ? null : <FileSpreadsheet aria-hidden className="size-3.5" />}
        {t('export.xlsx')}
      </Button>
    </div>
  );
}
