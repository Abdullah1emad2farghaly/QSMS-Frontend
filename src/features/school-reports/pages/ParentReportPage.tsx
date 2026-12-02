import { ExternalLink } from 'lucide-react';
import { useCallback, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { FormField } from '@/components/ui';
import { ParentPicker } from '@/features/parents';
import { formatBusinessDate, ReportSection, StudentSections } from '@/features/reports';
import { SCHOOL_AREA_ROUTES } from '@/features/schools';

import { OutsideNotice } from '../components/OutsideNotice';
import { ReportResult } from '../components/ReportResult';
import { SchoolReportFrame } from '../components/SchoolReportFrame';
import { SubjectLink, subjectReportHref } from '../components/SubjectLinks';
import { SCHOOL_REPORTS_ROUTES } from '../constants/routes';
import { useSchoolReportFilters } from '../hooks/useSchoolReportFilters';
import { useReportSchool, useWholeParentReport } from '../hooks/useSchoolReports';
import { toSchoolReportQuery, withPeriod } from '../utils/school-report-query';

/**
 * `GET /reports/parent`: ONE Parent of the active school and the full report
 * of each child here, for the period. The API reports on every school the
 * manager runs (no `schoolId` parameter), so the whole report is read and
 * only this school's children are shown; the files are offered only when
 * they hold nothing else.
 */
export default function ParentReportPage() {
  const { t, i18n } = useTranslation('reports');
  const { t: ts } = useTranslation('schoolReports');
  const language = i18n.resolvedLanguage ?? i18n.language;
  const { schoolId } = useReportSchool();
  const state = useSchoolReportFilters();
  const { filters } = state;
  const parentId = state.subject('parent');
  const query = useMemo(
    () => toSchoolReportQuery('parent', schoolId, filters, { subjectId: parentId }),
    [schoolId, filters, parentId],
  );
  const ready = state.problem === null && parentId !== null;
  const report = useWholeParentReport(query, ready);
  const outside = (report.data?.outside ?? 0) > 0;
  const groupHref = useCallback(
    (groupId: string) => subjectReportHref('group', groupId, filters),
    [filters],
  );

  return (
    <SchoolReportFrame
      page="parents"
      kind="parent"
      state={state}
      query={query}
      ready={ready && report.data !== undefined}
      exportable={!outside}
      exportNote={ts('outside.exportNote')}
      back={{
        to: withPeriod(SCHOOL_REPORTS_ROUTES.report('parents'), filters),
        label: t('parent.back'),
      }}
      produced={report.data?.report}
      controls={
        <FormField label={ts('subject.parent')} required>
          {(control) => (
            <ParentPicker
              {...control}
              value={parentId}
              onChange={(parent) => state.setSubject('parent', parent?.id ?? null)}
            />
          )}
        </FormField>
      }
    >
      <ReportResult
        hint={
          parentId === null
            ? ts('subject.chooseParent')
            : state.problem !== null
              ? t('period.completeDates')
              : null
        }
        report={report}
      >
        {({ report: data }) => (
          <>
            {outside ? <OutsideNotice message={ts('outside.parent')} /> : null}
            <ReportSection
              title={data.parent.name}
              description={ts('subject.childrenHere')}
              aside={
                <Link
                  to={SCHOOL_AREA_ROUTES.parent(data.parent.id)}
                  className="inline-flex items-center gap-1.5 rounded-sm text-sm font-medium text-primary hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                >
                  {ts('subject.openParent')}
                  <ExternalLink aria-hidden className="size-3.5" />
                </Link>
              }
            >
              {data.parent.children.length === 0 ? (
                <p className="text-sm text-muted-foreground">{ts('subject.noChildrenHere')}</p>
              ) : (
                <ul className="flex flex-wrap gap-2" aria-label={t('parents.children')}>
                  {data.parent.children.map((child) => (
                    <li
                      key={child.id}
                      className="rounded-lg border border-border px-3 py-1.5 text-sm"
                    >
                      <SubjectLink kind="student" id={child.id} filters={filters}>
                        {child.name ?? t('unnamed.person')}
                      </SubjectLink>
                    </li>
                  ))}
                </ul>
              )}
            </ReportSection>

            {data.childReports.map((child) => (
              <article
                key={child.student.id}
                aria-label={child.student.name ?? t('unnamed.person')}
                className="space-y-4 border-t border-border pt-6"
              >
                <header className="space-y-1">
                  <h2 className="text-lg font-semibold">
                    <SubjectLink kind="student" id={child.student.id} filters={filters}>
                      {child.student.name ?? t('unnamed.person')}
                    </SubjectLink>
                  </h2>
                  <p className="text-sm text-muted-foreground">
                    {t('student.countedFrom')}{' '}
                    {child.effectiveStartDate
                      ? formatBusinessDate(child.effectiveStartDate, language)
                      : t('student.sinceJoining')}
                  </p>
                </header>
                <StudentSections report={child} groupHref={groupHref} />
              </article>
            ))}
          </>
        )}
      </ReportResult>
    </SchoolReportFrame>
  );
}
