/**
 * Public API of the "reports" feature (Organization Manager reports of the
 * ACTIVE organization). Routes are exposed separately through `./routes`.
 *
 * The report endpoints, their types and the presentational parts below are
 * shared with the School Manager's reports (`features/school-reports`), which
 * bring their own scope (the active school), filters and pages.
 */
export { REPORTS_ROUTES } from './constants/routes';

export { fileNameFrom, readBlobError, reportsApi, type PagedReport } from './api/reports.api';
export { useReportExport } from './hooks/useReports';
export { CountsBreakdown, type BreakdownPart } from './components/CountsBreakdown';
export { ExportButtons } from './components/ExportButtons';
export { fulfilmentParts } from './components/FulfilmentReport';
export { AttendanceCell, FulfilmentCell } from './components/LearningCells';
export { PeriodFields, type PeriodValue } from './components/PeriodFields';
export { ReportFigures, type ReportFigure } from './components/ReportFigures';
export { ReportSection } from './components/ReportPage';
export {
  ReportError,
  ReportHint,
  ReportSkeleton,
  reportErrorMessage,
} from './components/ReportStates';
export { Count, NUMBER_COLUMN, ReportTable, type ReportPaging } from './components/ReportTable';
export { ScoreBars } from './components/ScoreBars';
export { ScoreCell } from './components/ScoreCell';
export { StudentSections } from './pages/StudentReportPage';
export { StudentSessions } from './components/StudentSessions';
export type {
  AttendanceCounts,
  AttendanceReport,
  AttendanceRow,
  EvaluationReport,
  EvaluationRow,
  FulfilmentCounts,
  FulfilmentReport,
  FulfilmentRow,
  GroupReport,
  ParentListReport,
  ParentListRow,
  ParentReport,
  PaymentReport,
  PaymentRow,
  PeriodKind,
  ReportPeriod,
  StudentReport,
  StudentSessionRow,
  StudentSessionsReport,
  TeacherGroupStint,
  TeacherReport,
} from './types/report.types';
export { PERIOD_KINDS, SCORE_CATEGORIES } from './types/report.types';
export type { ExportFormat, FileReportKind, ReportKind } from './types/report-kinds';
export { formatBillingMonth, formatBusinessDate } from './utils/report-format';
export { periodProblem, type PeriodProblem } from './utils/report-query';
