/**
 * Public API of the "academics" feature (School Manager: attendance,
 * memorization, revision and evaluations of the active school's sessions and
 * students). Its pages are reached through `./routes` (router only). The
 * Teacher area reuses the attendance types, badge, toggle and `isCorrected`.
 */
export { AttendanceStatusBadge } from './components/AttendanceStatusBadge';
export { AttendanceToggle } from './components/AttendanceToggle';
export { academicKeys } from './constants/query-keys';
export type {
  AttendanceBatchResult,
  AttendanceOutcome,
  AttendanceRecord,
  AttendanceStatus,
  SessionAttendance,
} from './types/academics.types';
export { ATTENDANCE_STATUSES } from './types/academics.types';
export { isCorrected } from './utils/academics-display';
