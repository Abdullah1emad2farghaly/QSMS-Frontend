/**
 * Public API of the "groups" feature (School Manager: the groups of the active
 * school, their Teacher, students, weekly schedule and class sessions). The
 * academics feature reads a session, its group and its roster through these.
 * Routes are exposed separately through `./routes` (router only).
 */
export { ClassSessionBadge } from './components/GroupBadges';
export { useAllGroupMembers } from './hooks/useGroupMembers';
export { useActiveGroups, useGroup, useSchoolGroups } from './hooks/useGroups';
export { useClassSession } from './hooks/useSchedule';
export type {
  ClassSession,
  ClassSessionStatus,
  DayOfWeek,
  Group,
  GroupMember,
  GroupStatus,
  GroupWithSessionState,
} from './types/group.types';
export { BUSINESS_TIME_ZONE, DAYS_OF_WEEK } from './types/group.types';
