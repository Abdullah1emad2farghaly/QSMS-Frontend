import type { ReactNode } from 'react';
import { Link } from 'react-router';

import { SCHOOL_REPORTS_ROUTES } from '../constants/routes';
import {
  SUBJECT_PARAM,
  withPeriod,
  type SchoolReportFilters,
  type SubjectKind,
} from '../utils/school-report-query';

/** The report of one group, student, teacher or parent of the school, for the same period. */
export function subjectReportHref(kind: SubjectKind, id: string, filters: SchoolReportFilters) {
  return withPeriod(SCHOOL_REPORTS_ROUTES.report(kind), filters, { [SUBJECT_PARAM[kind]]: id });
}

/** A name that opens that subject's report (one level down: school → group → student). */
export function SubjectLink({
  kind,
  id,
  filters,
  children,
}: {
  kind: SubjectKind;
  id: string;
  filters: SchoolReportFilters;
  children: ReactNode;
}) {
  return (
    <Link
      to={subjectReportHref(kind, id, filters)}
      className="rounded-sm font-medium break-words hover:text-primary hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
    >
      {children}
    </Link>
  );
}
