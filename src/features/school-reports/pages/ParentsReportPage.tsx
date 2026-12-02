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
  type ParentListRow,
} from '@/features/reports';

import { ReportResult } from '../components/ReportResult';
import { SchoolReportFrame } from '../components/SchoolReportFrame';
import { SubjectLink } from '../components/SubjectLinks';
import { useSchoolReportFilters } from '../hooks/useSchoolReportFilters';
import { useReportSchool, useSchoolReport } from '../hooks/useSchoolReports';
import { toSchoolReportQuery } from '../utils/school-report-query';

/**
 * `GET /reports/parents` with the ACTIVE school (`schoolId`): one row per
 * Parent linked to it, with their children there. No period (the links as
 * they are now), no search or sort in the API; pages from the API. Each
 * Parent opens their report, each child theirs.
 */
export default function ParentsReportPage() {
  const { t } = useTranslation('reports');
  const { schoolId } = useReportSchool();
  const state = useSchoolReportFilters();
  const { filters, page } = state;
  const query = useMemo(
    () => toSchoolReportQuery('parents', schoolId, filters, { page }),
    [schoolId, filters, page],
  );
  const report = useSchoolReport('parents', query, reportsApi.parents);

  const columns = useMemo<ColumnDef<ParentListRow, unknown>[]>(
    () => [
      {
        id: 'parent',
        header: t('parents.parent'),
        cell: ({ row }) => (
          <div className="min-w-0 space-y-0.5">
            <SubjectLink kind="parent" id={row.original.parentId} filters={filters}>
              {row.original.name ?? t('unnamed.person')}
            </SubjectLink>
            {row.original.phone ? (
              <p className="text-xs text-muted-foreground">
                <bdi dir="ltr">{row.original.phone}</bdi>
              </p>
            ) : null}
          </div>
        ),
      },
      {
        id: 'children',
        header: t('parents.children'),
        cell: ({ row }) =>
          row.original.children.length === 0 ? (
            <span className="text-muted-foreground">{t('parents.noChildren')}</span>
          ) : (
            <ul className="space-y-0.5">
              {row.original.children.map((child) => (
                <li key={child.studentId}>
                  <SubjectLink kind="student" id={child.studentId} filters={filters}>
                    {child.name}
                  </SubjectLink>
                </li>
              ))}
            </ul>
          ),
      },
      {
        id: 'childrenCount',
        header: t('parents.childrenCount'),
        meta: NUMBER_COLUMN,
        cell: ({ row }) => <Count value={row.original.childrenCount} />,
      },
    ],
    [t, filters],
  );

  return (
    <SchoolReportFrame
      page="parents"
      kind="parents"
      state={state}
      query={query}
      ready
      withPeriod={false}
      produced={report.data?.report}
    >
      <ReportResult hint={null} report={report}>
        {({ report: data, meta }) => (
          <>
            <ReportFigures
              label={t('figures.label')}
              figures={[{ id: 'parents', label: t('parents.total'), value: data.totals.parents }]}
            />
            <ReportSection title={t('parents.rowsTitle')}>
              <ReportTable
                caption={t('parents.rowsTitle')}
                columns={columns}
                rows={data.rows}
                getRowId={(row) => row.parentId}
                busy={report.isPlaceholderData}
                emptyTitle={t('parents.emptyTitle')}
                paging={{ meta, page, onPageChange: state.setPage, disabled: report.isFetching }}
              />
            </ReportSection>
          </>
        )}
      </ReportResult>
    </SchoolReportFrame>
  );
}
