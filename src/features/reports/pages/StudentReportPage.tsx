import type { ColumnDef } from '@tanstack/react-table';
import { useCallback, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { Badge, FormField, StatusBadge, type StatusTone } from '@/components/ui';
import { SchoolPicker, type School } from '@/features/schools';
import { formatNumber } from '@/lib/utils/format-number';

import { reportsApi } from '../api/reports.api';
import { CountsBreakdown } from '../components/CountsBreakdown';
import { fulfilmentParts } from '../components/FulfilmentReport';
import { ReportFigures } from '../components/ReportFigures';
import { ReportPage, ReportSection } from '../components/ReportPage';
import { ReportError, ReportHint, ReportSkeleton } from '../components/ReportStates';
import { Count, NUMBER_COLUMN, ReportTable, type ReportPaging } from '../components/ReportTable';
import { ScoreBars } from '../components/ScoreBars';
import { StudentPicker } from '../components/SubjectPickers';
import { REPORT_PAGE_SIZE, useReportFilters } from '../hooks/useReportFilters';
import { useReport } from '../hooks/useReports';
import type { ExamResultRow, SelectorStudent, StudentReport } from '../types/report.types';
import { formatBillingMonth, formatBusinessDate } from '../utils/report-format';
import { toReportQuery } from '../utils/report-query';

const SUBSCRIPTION: Record<
  'PAID' | 'UNPAID' | 'WAIVED',
  { tone: StatusTone; label: 'payment.paid' | 'payment.unpaid' | 'payment.waived' }
> = {
  PAID: { tone: 'success', label: 'payment.paid' },
  UNPAID: { tone: 'warning', label: 'payment.unpaid' },
  WAIVED: { tone: 'neutral', label: 'payment.waived' },
};

type PerGroupRow = StudentReport['sections']['attendance']['rows'][number];
type PerGroupFulfilment = StudentReport['sections']['memorization']['rows'][number];

/**
 * The sections of one STUDENT report: the student report itself, and each child
 * of the Parent report (which returns every child's sections whole).
 */
export function StudentSections({
  report,
  examPaging,
  groupHref,
}: {
  report: StudentReport;
  examPaging?: ReportPaging;
  /** Optional: where a group's name leads (the School Manager's group report). */
  groupHref?: (groupId: string) => string;
}) {
  const { t, i18n } = useTranslation('reports');
  const language = i18n.resolvedLanguage ?? i18n.language;
  const { sections } = report;
  const groupName = useCallback(
    (groupId: string, name: string | null) => {
      const label = name ?? t('unnamed.group');
      return groupHref ? (
        <Link
          to={groupHref(groupId)}
          className="rounded-sm font-medium hover:text-primary hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        >
          {label}
        </Link>
      ) : (
        label
      );
    },
    [t, groupHref],
  );

  const attendanceColumns = useMemo<ColumnDef<PerGroupRow, unknown>[]>(
    () => [
      {
        id: 'group',
        header: t('columns.group'),
        cell: ({ row }) => groupName(row.original.groupId, row.original.groupName),
      },
      {
        id: 'present',
        header: t('attendance.present'),
        meta: NUMBER_COLUMN,
        cell: ({ row }) => <Count value={row.original.present} />,
      },
      {
        id: 'absent',
        header: t('attendance.absent'),
        meta: NUMBER_COLUMN,
        cell: ({ row }) => <Count value={row.original.absent} />,
      },
      {
        id: 'total',
        header: t('attendance.total'),
        meta: NUMBER_COLUMN,
        cell: ({ row }) => <Count value={row.original.total} />,
      },
    ],
    [t, groupName],
  );
  const fulfilmentColumns = useMemo<ColumnDef<PerGroupFulfilment, unknown>[]>(
    () => [
      {
        id: 'group',
        header: t('columns.group'),
        cell: ({ row }) => groupName(row.original.groupId, row.original.groupName),
      },
      {
        id: 'records',
        header: t('fulfilment.records'),
        meta: NUMBER_COLUMN,
        cell: ({ row }) => <Count value={row.original.records} />,
      },
      {
        id: 'fulfilled',
        header: t('fulfilment.fulfilled'),
        meta: NUMBER_COLUMN,
        cell: ({ row }) => <Count value={row.original.fulfilled} />,
      },
      {
        id: 'notFulfilled',
        header: t('fulfilment.notFulfilled'),
        meta: NUMBER_COLUMN,
        cell: ({ row }) => <Count value={row.original.notFulfilled} />,
      },
      {
        id: 'unscheduled',
        header: t('fulfilment.unscheduled'),
        meta: NUMBER_COLUMN,
        cell: ({ row }) => <Count value={row.original.unscheduled} />,
      },
    ],
    [t, groupName],
  );
  const examColumns = useMemo<ColumnDef<ExamResultRow, unknown>[]>(
    () => [
      {
        id: 'date',
        header: t('exams.date'),
        cell: ({ row }) => formatBusinessDate(row.original.examDate, language),
      },
      {
        id: 'group',
        header: t('columns.group'),
        cell: ({ row }) => groupName(row.original.groupId, row.original.groupName),
      },
      {
        id: 'outcome',
        header: t('exams.outcome'),
        cell: ({ row }) => (
          <StatusBadge
            tone={row.original.outcome === 'EXAMINED' ? 'success' : 'neutral'}
            label={t(`exams.outcomes.${row.original.outcome}`)}
          />
        ),
      },
      {
        id: 'score',
        header: t('exams.score'),
        meta: NUMBER_COLUMN,
        cell: ({ row }) =>
          row.original.total === null ? (
            <span className="text-muted-foreground">{t('exams.noScore')}</span>
          ) : (
            t('exams.scoreOf', {
              total: formatNumber(row.original.total, language),
              max: formatNumber(row.original.maxTotal, language),
            })
          ),
      },
    ],
    [t, language, groupName],
  );

  return (
    <div className="space-y-6">
      <ReportFigures
        label={t('figures.label')}
        figures={[
          {
            id: 'present',
            label: t('attendance.present'),
            value: sections.attendance.totals.present,
            tone: 'success',
          },
          {
            id: 'absent',
            label: t('attendance.absent'),
            value: sections.attendance.totals.absent,
            tone: 'danger',
          },
          {
            id: 'memorization',
            label: t('student.memorizationRecords'),
            value: sections.memorization.totals.records,
          },
          {
            id: 'revision',
            label: t('student.revisionRecords'),
            value: sections.revision.totals.records,
          },
          {
            id: 'evaluations',
            label: t('evaluation.evaluations'),
            value: sections.evaluations.totals.evaluations,
          },
          { id: 'exams', label: t('exams.examined'), value: sections.examResults.counts.examined },
        ]}
      />

      <ReportSection title={t('attendance.title')}>
        <ReportTable
          caption={t('attendance.title')}
          columns={attendanceColumns}
          rows={sections.attendance.rows}
          getRowId={(row) => row.groupId}
          emptyTitle={t('attendance.noRecords')}
        />
      </ReportSection>

      <div className="grid gap-6 xl:grid-cols-2">
        {(['memorization', 'revision'] as const).map((section) => (
          <ReportSection key={section} title={t(`student.${section}Title`)}>
            <div className="space-y-5">
              <CountsBreakdown
                title={t('fulfilment.records')}
                total={sections[section].totals.records}
                emptyLabel={t('fulfilment.noRecords')}
                parts={fulfilmentParts(sections[section].totals, t)}
              />
              <ReportTable
                caption={t(`student.${section}Title`)}
                columns={fulfilmentColumns}
                rows={sections[section].rows}
                getRowId={(row) => row.groupId}
                emptyTitle={t('fulfilment.noRecords')}
              />
            </div>
          </ReportSection>
        ))}
      </div>

      <ReportSection
        title={t('evaluation.averagesTitle')}
        description={t('evaluation.averagesDescription')}
      >
        <ScoreBars figures={sections.evaluations.totals} />
      </ReportSection>

      <ReportSection
        title={t('exams.title')}
        description={t('exams.counts', {
          examined: formatNumber(sections.examResults.counts.examined, language),
          absent: formatNumber(sections.examResults.counts.absent, language),
        })}
      >
        <ReportTable
          caption={t('exams.title')}
          columns={examColumns}
          rows={sections.examResults.rows}
          getRowId={(row) => row.examId}
          emptyTitle={t('exams.none')}
          {...(examPaging ? { paging: examPaging } : {})}
        />
      </ReportSection>

      {sections.subscriptions ? (
        <ReportSection
          title={t('student.subscriptionsTitle')}
          description={t('student.subscriptionsNow')}
        >
          {sections.subscriptions.rows.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t('student.noSubscriptions')}</p>
          ) : (
            <ul className="flex flex-wrap gap-2">
              {sections.subscriptions.rows.map((row) => (
                <li
                  key={row.month}
                  className="flex items-center gap-2 rounded-lg border border-border px-3 py-2 text-sm"
                >
                  <span>{formatBillingMonth(row.month, language)}</span>
                  <StatusBadge
                    tone={SUBSCRIPTION[row.status].tone}
                    label={t(SUBSCRIPTION[row.status].label)}
                  />
                </li>
              ))}
            </ul>
          )}
        </ReportSection>
      ) : null}

      <ReportSection title={t('student.groupHistoryTitle')}>
        {sections.groupHistory.rows.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t('student.noGroups')}</p>
        ) : (
          <ol className="divide-y divide-border">
            {sections.groupHistory.rows.map((row) => (
              <li
                key={`${row.groupId}-${row.from}`}
                className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm"
              >
                <span className="font-medium">{groupName(row.groupId, row.groupName)}</span>
                <span className="flex items-center gap-2 text-muted-foreground">
                  {t('student.period', {
                    from: formatBusinessDate(row.from, language),
                    to: row.to ? formatBusinessDate(row.to, language) : t('student.periodOpen'),
                  })}
                  {row.current ? <Badge tone="success">{t('student.current')}</Badge> : null}
                </span>
              </li>
            ))}
          </ol>
        )}
      </ReportSection>
    </div>
  );
}

/** `GET /reports/student`: everything about ONE student of the active organization. */
export default function StudentReportPage() {
  const { t, i18n } = useTranslation('reports');
  const language = i18n.resolvedLanguage ?? i18n.language;
  const state = useReportFilters();
  const [school, setSchool] = useState<School | null>(null);
  const [student, setStudent] = useState<SelectorStudent | null>(null);
  const query = useMemo(
    () =>
      toReportQuery(
        'student',
        { ...state.filters, studentId: student?.id ?? null },
        { page: state.page, pageSize: REPORT_PAGE_SIZE },
      ),
    [state.filters, state.page, student],
  );
  const ready = state.problem === null && student !== null;
  const report = useReport('student', query, reportsApi.student, { enabled: ready });
  const data = report.data?.report;

  return (
    <ReportPage
      kind="student"
      filters={state}
      query={query}
      ready={ready}
      withSchool={false}
      produced={data}
      error={report.error}
      subject={
        <>
          <FormField label={t('subject.school')} hint={t('subject.schoolHint')} required>
            {(control) => (
              <SchoolPicker
                {...control}
                value={school}
                onChange={(next) => {
                  setSchool(next);
                  setStudent(null);
                  state.setPage(1);
                }}
              />
            )}
          </FormField>
          <FormField label={t('subject.student')} required>
            {(control) => (
              <StudentPicker
                {...control}
                schoolId={school?.id ?? null}
                value={student}
                onChange={(next) => {
                  setStudent(next);
                  state.setPage(1);
                }}
              />
            )}
          </FormField>
        </>
      }
    >
      {student === null ? (
        <ReportHint message={t('subject.chooseStudent')} />
      ) : state.problem !== null ? (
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
          <ReportSection title={data.student.name ?? t('unnamed.person')}>
            <dl className="grid gap-4 text-sm sm:grid-cols-3">
              <div>
                <dt className="text-muted-foreground">{t('columns.school')}</dt>
                <dd className="mt-1 font-medium">
                  {data.student.schoolName ?? t('unnamed.school')}
                </dd>
              </div>
              <div>
                <dt className="text-muted-foreground">{t('student.joined')}</dt>
                <dd className="mt-1 font-medium">
                  {formatBusinessDate(data.student.joinDate, language)}
                </dd>
              </div>
              <div>
                <dt className="text-muted-foreground">{t('student.countedFrom')}</dt>
                <dd className="mt-1 font-medium">
                  {data.effectiveStartDate
                    ? formatBusinessDate(data.effectiveStartDate, language)
                    : t('student.sinceJoining')}
                </dd>
              </div>
            </dl>
          </ReportSection>
          <StudentSections
            report={data}
            examPaging={{
              meta: report.data.meta,
              page: state.page,
              onPageChange: state.setPage,
              disabled: report.isFetching,
            }}
          />
        </div>
      )}
    </ReportPage>
  );
}
