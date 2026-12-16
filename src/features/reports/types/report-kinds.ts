/**
 * Every report the Organization Manager can open. `parents` (0.74.0) lists the
 * Parents of the active organization; the detailed `parent` report is opened
 * from that list, the only documented source of a `parentId`.
 */
export type AggregatedReportKind =
  | 'payment'
  | 'attendance'
  | 'memorization'
  | 'revision'
  | 'evaluation';
export type DetailedReportKind = 'student' | 'group' | 'teacher';
export type ReportKind = AggregatedReportKind | DetailedReportKind | 'parents' | 'parent';

export const AGGREGATED_REPORTS: readonly AggregatedReportKind[] = [
  'payment',
  'attendance',
  'memorization',
  'revision',
  'evaluation',
];
export const DETAILED_REPORTS: readonly DetailedReportKind[] = ['student', 'group', 'teacher'];

/** Reports whose JSON is paginated (`page`, `pageSize`, `meta`); payment and attendance return every row. */
export const PAGINATED_REPORTS: ReadonlySet<ReportKind> = new Set<ReportKind>([
  'memorization',
  'revision',
  'evaluation',
  'student',
  'group',
  'teacher',
  'parents',
  'parent',
]);

/** Reports that take `schoolId` (the aggregated ones and the Parents list). */
export const SCHOOL_FILTER_REPORTS: ReadonlySet<ReportKind> = new Set<ReportKind>([
  ...AGGREGATED_REPORTS,
  'parents',
]);

/** Reports without a period: the Parents list shows the current links. */
export const UNDATED_REPORTS: ReadonlySet<ReportKind> = new Set<ReportKind>(['parents']);

export type ExportFormat = 'csv' | 'xlsx';

/**
 * Every report with files: the kinds above, and the per-session STUDENT report
 * (0.91.0, School Manager and Parent), which is not one of the Organization
 * Manager's report pages.
 */
export type FileReportKind = ReportKind | 'studentSessions';

/** The path of a report under `/reports` (its files add `/csv` or `/xlsx`). */
export const reportPath = (kind: FileReportKind) =>
  kind === 'studentSessions' ? 'student/sessions' : kind;
