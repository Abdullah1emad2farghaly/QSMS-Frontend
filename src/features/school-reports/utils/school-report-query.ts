import { periodProblem, PERIOD_KINDS, type PeriodKind, type ReportKind } from '@/features/reports';

/**
 * What the School Manager chose, kept in the address so a report can be
 * shared, reloaded and reached from another report with the same period.
 * `group` narrows the four learning reports (the API's `groupId` filter).
 */
export interface SchoolReportFilters {
  period: PeriodKind;
  /** CUSTOM only, `YYYY-MM-DD` (Africa/Cairo business dates). */
  startDate: string;
  endDate: string;
  group: string | null;
}

export const DEFAULT_PERIOD: PeriodKind = 'THIS_MONTH';
export const SCHOOL_REPORT_PAGE_SIZE = 20;

/** Reports narrowed to the active school with `schoolId` (the API's scope is every school the manager runs). */
export const SCHOOL_NARROWED: ReadonlySet<ReportKind> = new Set<ReportKind>([
  'payment',
  'attendance',
  'memorization',
  'revision',
  'evaluation',
  'parents',
]);

/** Reports the API can narrow to one group (`groupId`). */
export const GROUP_FILTERED: ReadonlySet<ReportKind> = new Set<ReportKind>([
  'attendance',
  'memorization',
  'revision',
  'evaluation',
]);

/** Reports whose JSON comes in pages (`page`, `pageSize`, `meta`). */
export const PAGED: ReadonlySet<ReportKind> = new Set<ReportKind>([
  'memorization',
  'revision',
  'evaluation',
  'student',
  'group',
  'teacher',
  'parents',
  'parent',
]);

/** The subject of a detailed report, and the address parameter naming it. */
export const SUBJECT_PARAM = {
  student: 'studentId',
  group: 'groupId',
  teacher: 'teacherId',
  parent: 'parentId',
} as const;
export type SubjectKind = keyof typeof SUBJECT_PARAM;

const isPeriod = (value: string | null): value is PeriodKind =>
  value !== null && (PERIOD_KINDS as readonly string[]).includes(value);

/** The filters in the address (unknown values fall back to the defaults). */
export function readFilters(params: URLSearchParams): SchoolReportFilters {
  const period = params.get('period');
  return {
    period: isPeriod(period) ? period : DEFAULT_PERIOD,
    startDate: params.get('from') ?? '',
    endDate: params.get('to') ?? '',
    group: params.get('group') || null,
  };
}

/** The period part of an address, to open another report for the same period. */
export function periodSearch(filters: SchoolReportFilters): URLSearchParams {
  const params = new URLSearchParams();
  if (filters.period !== DEFAULT_PERIOD) params.set('period', filters.period);
  if (filters.period === 'CUSTOM') {
    if (filters.startDate) params.set('from', filters.startDate);
    if (filters.endDate) params.set('to', filters.endDate);
  }
  return params;
}

/** `path?…` with the period kept and the given parameters added. */
export function withPeriod(
  path: string,
  filters: SchoolReportFilters,
  extra: Record<string, string> = {},
): string {
  const params = periodSearch(filters);
  for (const [key, value] of Object.entries(extra)) params.set(key, value);
  const search = params.toString();
  return search ? `${path}?${search}` : path;
}

export const filtersProblem = (filters: SchoolReportFilters) => periodProblem(filters);

/**
 * The documented query of a report for the ACTIVE school: the period (dates
 * for CUSTOM only), `schoolId` wherever the API takes it (always the active
 * school: a manager of several schools would otherwise get all of them),
 * `groupId` for the learning reports when chosen, the subject of a detailed
 * report, and pages where the contract has them. `administrativeUnitId` is
 * never sent (refused for this role).
 */
export function toSchoolReportQuery(
  kind: ReportKind,
  schoolId: string,
  filters: SchoolReportFilters,
  options: { subjectId?: string | null; page?: number; pageSize?: number } = {},
): Record<string, string> {
  const query: Record<string, string> = {};
  if (kind !== 'parents') {
    query.period = filters.period;
    if (filters.period === 'CUSTOM') {
      query.startDate = filters.startDate;
      query.endDate = filters.endDate;
    }
  }
  if (SCHOOL_NARROWED.has(kind)) query.schoolId = schoolId;
  if (GROUP_FILTERED.has(kind) && filters.group) query.groupId = filters.group;
  if (options.subjectId) {
    if (kind === 'student') query.studentId = options.subjectId;
    if (kind === 'group') query.groupId = options.subjectId;
    if (kind === 'teacher') query.teacherId = options.subjectId;
    if (kind === 'parent') query.parentId = options.subjectId;
  }
  if (PAGED.has(kind)) {
    query.page = String(options.page ?? 1);
    query.pageSize = String(options.pageSize ?? SCHOOL_REPORT_PAGE_SIZE);
  }
  return query;
}
