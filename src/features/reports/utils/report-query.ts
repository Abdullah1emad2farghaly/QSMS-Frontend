import type { PeriodKind } from '../types/report.types';
import {
  PAGINATED_REPORTS,
  SCHOOL_FILTER_REPORTS,
  UNDATED_REPORTS,
  type ReportKind,
} from '../types/report-kinds';

/** What the user chose; turned into the documented query parameters by `toReportQuery`. */
export interface ReportFilters {
  period: PeriodKind;
  /** CUSTOM only, `YYYY-MM-DD`. */
  startDate: string;
  endDate: string;
  /** Aggregated reports only: narrow to one school of the active organization. */
  schoolId: string | null;
  /** Every report: narrow to one administrative unit and everything below it. */
  administrativeUnitId: string | null;
  /** Detailed reports: the report's subject. */
  studentId?: string | null;
  groupId?: string | null;
  teacherId?: string | null;
  parentId?: string | null;
}

export const DEFAULT_FILTERS: ReportFilters = {
  period: 'THIS_MONTH',
  startDate: '',
  endDate: '',
  schoolId: null,
  administrativeUnitId: null,
};

const DATE = /^\d{4}-\d{2}-\d{2}$/;

export type PeriodProblem =
  'startRequired' | 'endRequired' | 'invalidDate' | 'startAfterEnd' | null;

/** The API's own rules for a CUSTOM period, checked before sending (it still checks them). */
export function periodProblem(
  filters: Pick<ReportFilters, 'period' | 'startDate' | 'endDate'>,
): PeriodProblem {
  // (A report without a period keeps the default THIS_MONTH, which never has a problem.)
  if (filters.period !== 'CUSTOM') return null;
  if (!filters.startDate) return 'startRequired';
  if (!filters.endDate) return 'endRequired';
  if (!DATE.test(filters.startDate) || !DATE.test(filters.endDate)) return 'invalidDate';
  if (Number.isNaN(Date.parse(filters.startDate)) || Number.isNaN(Date.parse(filters.endDate)))
    return 'invalidDate';
  // ISO dates compare correctly as strings.
  return filters.startDate > filters.endDate ? 'startAfterEnd' : null;
}

/**
 * The documented query of a report: `period` (+ dates for CUSTOM only, which
 * the API requires; other kinds take none), the optional narrowing filters,
 * the subject of a detailed report, and `page`/`pageSize` only where the
 * contract paginates. Nothing else is ever sent.
 */
export function toReportQuery(
  kind: ReportKind,
  filters: ReportFilters,
  paging?: { page: number; pageSize: number },
): Record<string, string> {
  const query: Record<string, string> = {};
  // The Parents list has no period (it reports the current links).
  if (!UNDATED_REPORTS.has(kind)) {
    query.period = filters.period;
    if (filters.period === 'CUSTOM') {
      query.startDate = filters.startDate;
      query.endDate = filters.endDate;
    }
  }
  // Only the aggregated reports and the Parents list take `schoolId`.
  if (filters.schoolId && SCHOOL_FILTER_REPORTS.has(kind)) query.schoolId = filters.schoolId;
  if (filters.administrativeUnitId) query.administrativeUnitId = filters.administrativeUnitId;
  if (kind === 'student' && filters.studentId) query.studentId = filters.studentId;
  if (kind === 'group' && filters.groupId) query.groupId = filters.groupId;
  if (kind === 'teacher' && filters.teacherId) query.teacherId = filters.teacherId;
  if (kind === 'parent' && filters.parentId) query.parentId = filters.parentId;
  if (paging && PAGINATED_REPORTS.has(kind)) {
    query.page = String(paging.page);
    query.pageSize = String(paging.pageSize);
  }
  return query;
}
