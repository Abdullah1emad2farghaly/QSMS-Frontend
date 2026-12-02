import type { ColumnDef } from '@tanstack/react-table';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import {
  Count,
  NUMBER_COLUMN,
  ReportFigures,
  ReportSection,
  ReportTable,
  reportsApi,
  SCORE_CATEGORIES,
  ScoreBars,
  ScoreCell,
  type EvaluationRow,
} from '@/features/reports';

import { GroupFilter } from '../components/GroupFilter';
import { ReportResult } from '../components/ReportResult';
import { SchoolReportFrame } from '../components/SchoolReportFrame';
import { SubjectLink } from '../components/SubjectLinks';
import { useSchoolReportFilters } from '../hooks/useSchoolReportFilters';
import { useReportSchool, useSchoolReport } from '../hooks/useSchoolReports';
import { toSchoolReportQuery } from '../utils/school-report-query';

/**
 * `GET /reports/evaluation` for the ACTIVE school, optionally one group: per
 * category, how many scores and their mean (0–10) as the API computed them.
 * No combined score, ranking or rate is created.
 */
export default function EvaluationReportPage() {
  const { t } = useTranslation('reports');
  const { schoolId } = useReportSchool();
  const state = useSchoolReportFilters();
  const { filters, page } = state;
  const query = useMemo(
    () => toSchoolReportQuery('evaluation', schoolId, filters, { page }),
    [schoolId, filters, page],
  );
  const ready = state.problem === null;
  const report = useSchoolReport('evaluation', query, reportsApi.evaluation, { enabled: ready });

  const columns = useMemo<ColumnDef<EvaluationRow, unknown>[]>(
    () => [
      {
        id: 'student',
        header: t('columns.student'),
        cell: ({ row }) => (
          <SubjectLink kind="student" id={row.original.studentId} filters={filters}>
            {row.original.studentName ?? t('unnamed.person')}
          </SubjectLink>
        ),
      },
      {
        id: 'group',
        header: t('columns.group'),
        cell: ({ row }) => (
          <SubjectLink kind="group" id={row.original.groupId} filters={filters}>
            {row.original.groupName ?? t('unnamed.group')}
          </SubjectLink>
        ),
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
    [t, filters],
  );

  return (
    <SchoolReportFrame
      page="evaluation"
      kind="evaluation"
      state={state}
      query={query}
      ready={ready}
      produced={report.data?.report}
      controls={<GroupFilter state={state} />}
    >
      <ReportResult hint={ready ? null : t('period.completeDates')} report={report}>
        {({ report: data, meta }) => (
          <>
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
                paging={{ meta, page, onPageChange: state.setPage, disabled: report.isFetching }}
              />
            </ReportSection>
          </>
        )}
      </ReportResult>
    </SchoolReportFrame>
  );
}
