/**
 * Public API of the "academics" feature (School Manager: attendance,
 * memorization, revision and evaluations of the active school's sessions and
 * students). Its pages are reached through `./routes` (router only). The
 * Teacher area reuses the attendance, study (memorization, revision) and
 * evaluation types, badges, toggle, `RangeView`, `EvaluationScores` and `isCorrected`;
 * the Parent area reuses the history sorts, the attendance badge, `RangeView` and `MatchBadge`.
 */
export { AttendanceStatusBadge } from './components/AttendanceStatusBadge';
export { AttendanceToggle } from './components/AttendanceToggle';
export { EvaluationScores, formatScore } from './components/EvaluationScores';
export { RangeView } from './components/RangeView';
export { MatchBadge } from './components/StudyPanel';
export { academicKeys } from './constants/query-keys';
export type {
  AttendanceBatchResult,
  AttendanceOutcome,
  AttendanceRecord,
  AttendanceStatus,
  Evaluation,
  EvaluationCategory,
  QuranRange,
  RangeDirection,
  RangeUnit,
  RevisionRange,
  SessionAttendance,
  SessionEvaluations,
  SessionRecitation,
  SessionStudy,
  StudyAssignment,
  StudyRecord,
} from './types/academics.types';
export {
  ATTENDANCE_STATUSES,
  EVALUATION_CATEGORIES,
  HISTORY_SORTS,
  MAX_SCORE,
  type HistoryParams,
  type HistorySort,
  type StudyKind,
} from './types/academics.types';
export { isCorrected } from './utils/academics-display';
