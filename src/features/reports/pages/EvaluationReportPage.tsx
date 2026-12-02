import type { ColumnDef } from '@tanstack/react-table';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import { reportsApi } from '../api/reports.api';
import { ReportFigures } from '../components/ReportFigures';
import { ReportPage, ReportSection } from '../components/ReportPage';
import { ReportError, ReportHint, ReportSkeleton } from '../components/ReportStates';
import { Count, NUMBER_COLUMN, ReportTable } from '../components/ReportTable';
import { ScoreBars } from '../components/ScoreBars';
import { ScoreCell } from '../components/ScoreCell';
import { REPORT_PAGE_SIZE, useReportFilters } from '../hooks/useReportFilters';
import { useReport } from '../hooks/useReports';
import { SCORE_CATEGORIES, type EvaluationRow } from '../types/report.types';
import { toReportQuery } from '../utils/report-query';

/**
 * `GET /reports/evaluation`: per category, how many scores and their mean (0–10),
 * as the API computed them. No combined score, ranking or rate is created here.
 */
export default function EvaluationReportPage() {
  const { t } = useTranslation('reports');
  const state = useReportFilters();
  const query = useMemo(
    () =>
      toReportQuery('evaluation', state.filters, { page: state.page, pageSize: REPORT_PAGE_SIZE }),
    [state.filters, state.page],
  );
  const ready = state.problem === null;
  const report = useReport('evaluation', query, reportsApi.evaluation, { enabled: ready });
  const data = report.data?.report;

  const columns = useMemo<ColumnDef<EvaluationRow, unknown>[]>(
    () => [
      {
        id: 'student',
        header: t('columns.student'),
        cell: ({ row }) => row.original.studentName ?? t('unnamed.person'),
      },
      {
        id: 'group',
        header: t('columns.group'),
        cell: ({ row }) => row.original.groupName ?? t('unnamed.group'),
      },
      {
        id: 'school',
        header: t('columns.school'),
        cell: ({ row }) => row.original.schoolName ?? t('unnamed.school'),
      },
      {
        id: 'evaluations',
        header: t('evaluation.evaluations'),
        meta: NUMBER_COLUMN,
        cell: ({ row }) => <Count value={row.original.evaluations} />,
      },
      ...SCORE_CATEGORIES.map<ColumnDef<EvaluationRow, unknown>>((category) => ({
        id: category,
        header: t(`scores.${category}`),
        meta: NUMBER_COLUMN,
        cell: ({ row }) => <ScoreCell score={row.original.scores[category]} />,
      })),
    ],
    [t],
  );

  return (
    <ReportPage
      kind="evaluation"
      filters={state}
      query={query}
      ready={ready}
      withSchool
      produced={data}
      error={report.error}
    >
      {!ready ? (
        <ReportHint message={t('period.completeDates')} />
      ) : report.isError && !report.data ? (
        <ReportError
          error={report.error}
          retrying={report.isFetching}
          onRetry={() => void report.refetch()}
        />
      ) : !report.data || !data ? (
        <ReportSkeleton />
      ) : (
        <div className="space-y-6" aria-busy={report.isPlaceholderData || undefined}>
          <ReportFigures
            label={t('figures.label')}
            figures={[
              {
                id: 'evaluations',
                label: t('evaluation.evaluations'),
                value: data.totals.evaluations,
              },
              ...SCORE_CATEGORIES.map((category) => ({
                id: category,
                label: t('evaluation.scoresOf', { category: t(`scores.${category}`) }),
                value: data.totals.scores[category].count,
              })),
            ]}
          />
          <ReportSection
            title={t('evaluation.averagesTitle')}
            description={t('evaluation.averagesDescription')}
          >
            <ScoreBars figures={data.totals} />
          </ReportSection>
          <ReportSection title={t('evaluation.rowsTitle')} description={t('pagedRowsNote')}>
            <ReportTable
              caption={t('evaluation.rowsTitle')}
              columns={columns}
              rows={data.rows}
              getRowId={(row) => `${row.studentId}-${row.groupId}`}
              busy={report.isPlaceholderData}
              emptyTitle={t('evaluation.emptyTitle')}
              emptyDescription={t('emptyDescription')}
              paging={{
                meta: report.data.meta,
                page: state.page,
                onPageChange: state.setPage,
                disabled: report.isFetching,
              }}
            />
          </ReportSection>
        </div>
      )}
    </ReportPage>
  );
}
