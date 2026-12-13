/**
 * Types mirroring the Swagger "Groups", "Group Schedules" and "Class Sessions"
 * contracts (API 0.77.2), School Manager view. Field names and nullability
 * follow Swagger.
 */

export type GroupStatus = 'ACTIVE' | 'ARCHIVED';
export const GROUP_STATUSES: readonly GroupStatus[] = ['ACTIVE', 'ARCHIVED'];

/** GROUP: one assignment for the whole group. INDIVIDUAL: student-specific assignments. */
export type LearningMode = 'GROUP' | 'INDIVIDUAL';
export const LEARNING_MODES: readonly LearningMode[] = ['GROUP', 'INDIVIDUAL'];

export type Progression = 'FORWARD' | 'BACKWARD';
export const PROGRESSIONS: readonly Progression[] = ['FORWARD', 'BACKWARD'];

/** OPEN while the group has a session OPEN or IN_PROGRESS (read at request time); CLOSED otherwise. */
export type SessionState = 'OPEN' | 'CLOSED';
export const SESSION_STATES: readonly SessionState[] = ['OPEN', 'CLOSED'];

/** `Group` (full view: School Manager). */
export interface Group {
  id: string;
  /** The group's ONE school. Never changes. */
  schoolId: string;
  organizationId: string;
  /** Unique among the ACTIVE groups of the school. */
  name: string;
  /** At most ONE Teacher; null while the group has none. */
  teacher: { id: string; name: string } | null;
  learningMode: LearningMode;
  progression: Progression;
  /** The surah NUMBER (1–114) the group starts from. */
  startingSurah: number;
  status: GroupStatus;
  /** Students CURRENTLY in the group (0 once ARCHIVED). */
  studentsCount: number;
  createdAt: string;
  updatedAt: string;
  /** Returned by the list and `GET /groups/{id}`, not by the change operations. */
  sessionState?: SessionState;
}

/**
 * `GroupWithSessionState`: an item of `GET /groups/schools/{schoolId}` (and of
 * `GET /groups/{id}`). `sessionState` is read at request time: OPEN while a
 * class session of the group is OPEN (from 15 minutes before its start) or
 * IN_PROGRESS; CLOSED otherwise.
 */
export interface GroupWithSessionState extends Group {
  sessionState: SessionState;
}

export type GroupSort = '-createdAt' | 'createdAt' | 'name' | '-name';
export const GROUP_SORTS: readonly GroupSort[] = ['-createdAt', 'createdAt', 'name', '-name'];

export interface GroupListParams {
  page: number;
  pageSize: number;
  sort: GroupSort;
  /** `filter[status]`; empty means every status. */
  statuses: GroupStatus[];
}

/** What the whole list is read with when it is filtered locally (no page). */
export type GroupListScope = Pick<GroupListParams, 'sort' | 'statuses'>;

/** `POST /groups` body. */
export interface CreateGroupRequest {
  schoolId: string;
  name: string;
  learningMode: LearningMode;
  progression: Progression;
  startingSurah: number;
  teacherId: string | null;
}

/** `PATCH /groups/{id}` body (ACTIVE groups only; the school never changes). */
export interface UpdateGroupRequest {
  name?: string;
  learningMode?: LearningMode;
  progression?: Progression;
  startingSurah?: number;
}

export type GroupHistoryAction = 'CREATED' | 'UPDATED' | 'TEACHER_CHANGED' | 'ARCHIVED';

/** An entry of `GET /groups/{id}/history` (oldest first; previous values only for what changed). */
export interface GroupHistoryEntry {
  id: string;
  groupId: string;
  action: GroupHistoryAction;
  actorId: string;
  occurredAt: string;
  reason: string | null;
  previousName: string | null;
  newName: string | null;
  previousTeacherId: string | null;
  newTeacherId: string | null;
  previousLearningMode: string | null;
  newLearningMode: string | null;
  previousProgression: string | null;
  newProgression: string | null;
  previousStartingSurah: number | null;
  newStartingSurah: number | null;
}

/** A student in the group now (`GET /groups/{id}/students`). */
export interface GroupMember {
  studentId: string;
  fullName: string;
  /** The student's status (ACTIVE or INACTIVE). */
  status: string;
  assignedAt: string;
}

export type MemberSort = 'assignedAt' | '-assignedAt';

export interface MemberListParams {
  page: number;
  pageSize: number;
  sort: MemberSort;
}

export type AssignmentEndReason = 'MANUAL' | 'MOVED' | 'GROUP_ARCHIVED' | 'STUDENT_ARCHIVED';

/** A period of a student in a group (`GET /groups/students/{studentId}/assignments`, oldest first). */
export interface GroupAssignment {
  id: string;
  groupId: string;
  /** The group's CURRENT name. */
  groupName: string | null;
  assignedAt: string;
  assignedBy: string;
  unassignedAt: string | null;
  unassignedBy: string | null;
  /** null while the period is current. */
  endReason: AssignmentEndReason | null;
}

/** Weekdays in the API's week order (Saturday first). */
export type DayOfWeek =
  | 'SATURDAY'
  | 'SUNDAY'
  | 'MONDAY'
  | 'TUESDAY'
  | 'WEDNESDAY'
  | 'THURSDAY'
  | 'FRIDAY';
export const DAYS_OF_WEEK: readonly DayOfWeek[] = [
  'SATURDAY',
  'SUNDAY',
  'MONDAY',
  'TUESDAY',
  'WEDNESDAY',
  'THURSDAY',
  'FRIDAY',
];

export type SlotRetireReason = 'REPLACED' | 'REMOVED' | 'GROUP_ARCHIVED';

/** A recurring weekly slot (`GroupScheduleSlot`). Times are local wall-clock `HH:MM`, no zone. */
export interface ScheduleSlot {
  id: string;
  groupId: string;
  dayOfWeek: DayOfWeek;
  startTime: string;
  endTime: string;
  status: 'ACTIVE' | 'RETIRED';
  createdAt: string;
  createdBy: string;
  retiredAt: string | null;
  retiredBy: string | null;
  retireReason: SlotRetireReason | null;
  replacedBySlotId: string | null;
}

/** `POST /group-schedules/{id}/slots` body; `PATCH` sends only what changes. */
export interface SlotRequest {
  dayOfWeek: DayOfWeek;
  startTime: string;
  endTime: string;
}

export type ClassSessionStatus = 'SCHEDULED' | 'OPEN' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED';
export const CLASS_SESSION_STATUSES: readonly ClassSessionStatus[] = [
  'SCHEDULED',
  'OPEN',
  'IN_PROGRESS',
  'COMPLETED',
  'CANCELLED',
];

/** A class session (`ClassSession`): an occurrence of a slot, moved through its states by the system. */
export interface ClassSession {
  id: string;
  schoolId: string;
  groupId: string;
  teacherId: string;
  slotId: string;
  /** Calendar date of the occurrence in the business zone (Africa/Cairo). */
  occurrenceDate: string;
  scheduledStart: string;
  scheduledEnd: string;
  status: ClassSessionStatus;
  createdAt: string;
  startedAt: string | null;
  completedAt: string | null;
  cancelledAt: string | null;
  cancelledBy: string | null;
  cancelSource: 'TEACHER' | 'SCHEDULE_SLOT_RETIRED' | null;
  cancelReason: string | null;
  slotRetireReason: SlotRetireReason | null;
  /**
   * 0.82.0: the substitute Teacher a School Manager assigned to THIS session
   * only (the group's Teacher did not come), or null. While set, the
   * substitute performs every Teacher action of the session; `teacherId`
   * stays the group's Teacher.
   */
  substituteTeacherId: string | null;
}

export type SessionSort = '-scheduledStart' | 'scheduledStart';

export interface SessionListParams {
  page: number;
  pageSize: number;
  sort: SessionSort;
  statuses: ClassSessionStatus[];
}

/** The API's archive / move reasons: at most 500 characters. */
export const MAX_GROUP_REASON_LENGTH = 500;
/** The API refuses a longer name (`INVALID_GROUP_NAME`). */
export const MAX_GROUP_NAME_LENGTH = 200;

/**
 * The business timezone the API documents for session dates and times
 * (`occurrenceDate` is "the calendar date ... in the business zone (Africa/Cairo)").
 */
export const BUSINESS_TIME_ZONE = 'Africa/Cairo';
