/**
 * Public API of the "activity-log" feature (the audit trail of the ACTIVE
 * organization). Routes are exposed separately through `./routes`.
 *
 * The endpoint and the presentational parts below are shared with the School
 * Manager's activity log (`features/school-activity`), which reads the same
 * endpoint in its own scope (the active school).
 */
export type {
  ActivitySort,
  AuditAction,
  AuditDetail,
  AuditLanguage,
  AuditRecord,
} from './types/activity.types';
export { AUDIT_ACTIONS } from './types/activity.types';
export { activityApi } from './api/activity.api';
export {
  ActionBadge,
  ActivitySentence,
  ActorName,
  EntityTypeLabel,
} from './components/ActivityLabels';
export { ActivityRecordView } from './components/ActivityRecordDialog';
