/**
 * Public API of the "academics" feature (School Manager: attendance,
 * memorization, revision and evaluations of the active school's sessions and
 * students). Its pages are reached through `./routes` (router only). The
 * Teacher area reuses the attendance, study (memorization, revision) and
 * evaluation types, badges, toggle, `RangeView`, `EvaluationScores` and `isCorrected`.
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
  SessionStudy,
  StudyAssignment,
  StudyRecord,
} from './types/academics.types';
export { ATTENDANCE_STATUSES, EVALUATION_CATEGORIES, MAX_SCORE } from './types/academics.types';
export { isCorrected } from './utils/academics-display';
