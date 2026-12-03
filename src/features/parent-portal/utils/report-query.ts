import { PERIOD_KINDS, type PeriodKind, type PeriodValue } from '@/features/reports';

/** The period a report opens with. */
export const DEFAULT_PERIOD: PeriodKind = 'THIS_MONTH';
/** Children per page of the Parent report, and exams per page of a student report. */
export const REPORT_PAGE_SIZE = 20;

const isPeriod = (value: string | null): value is PeriodKind =>
  value !== null && (PERIOD_KINDS as readonly string[]).includes(value);

/**
 * The period in the address (`period`, `from`, `to`; the same names as the
 * School Manager's reports), unknown values falling back to this month.
 */
export function readPeriod(params: URLSearchParams): PeriodValue {
  const period = params.get('period');
  return {
    period: isPeriod(period) ? period : DEFAULT_PERIOD,
    startDate: params.get('from') ?? '',
    endDate: params.get('to') ?? '',
  };
}

/** The address of `path` with the period kept (to open another report for the same period). */
export function withPeriod(path: string, value: PeriodValue): string {
  const params = new URLSearchParams();
  if (value.period !== DEFAULT_PERIOD) params.set('period', value.period);
  if (value.period === 'CUSTOM') {
    if (value.startDate) params.set('from', value.startDate);
    if (value.endDate) params.set('to', value.endDate);
  }
  const search = params.toString();
  return search ? `${path}?${search}` : path;
}

/**
 * The documented query of the Parent's reports: `period` (with both dates for
 * CUSTOM only, as the API requires), the subject (`studentId` for a student
 * report; a Parent's own report needs no `parentId`), and the page.
 * `administrativeUnitId` is never sent.
 */
export function toParentReportQuery(
  value: PeriodValue,
  { studentId, page }: { studentId?: string; page: number },
): Record<string, string> {
  const query: Record<string, string> = { period: value.period };
  if (value.period === 'CUSTOM') {
    query.startDate = value.startDate;
    query.endDate = value.endDate;
  }
  if (studentId) query.studentId = studentId;
  query.page = String(page);
  query.pageSize = String(REPORT_PAGE_SIZE);
  return query;
}
