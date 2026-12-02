import type { AttendanceBatchResult, SessionAttendance } from '@/features/academics';
import type {
  ClassSession,
  GroupMember,
  GroupWithSessionState,
  ScheduleSlot,
} from '@/features/groups';
import type { Teacher } from '@/features/teachers';
import { api, fetchAllPages, MAX_PAGE_SIZE } from '@/lib/api';

import type {
  CheckInRequest,
  GroupSessionParams,
  GroupStudentParams,
  OwnScheduleItem,
  RecordStudentsRequest,
  StudentTeacherView,
} from '../types/teacher-workspace.types';

const segment = (id: string) => encodeURIComponent(id);

/** Sessions are read newest first; one page usually covers a whole day. */
const SESSION_PAGE_SIZE = 20;
/** Guard against a runaway loop: far more sessions than one day can hold. */
const MAX_SESSION_PAGES = 10;

/**
 * The Teacher's own endpoints (TEACHER only per `x-authorization`). None takes
 * an id: the API derives the Teacher from the access token. The list endpoints
 * answer for EVERY school the Teacher is linked to; the hooks keep the active one.
 */
export const teacherWorkspaceApi = {
  /** `GET /teachers/me` (`teachers.teacher.read-own`): name, phone and linked schools. */
  me: () => api.get<Teacher>('/teachers/me'),

  /**
   * `GET /groups/mine` (`groups.group.list-own`): the ACTIVE groups the caller
   * teaches, each with `sessionState`. Every page is read (a Teacher has few).
   */
  groups: () =>
    fetchAllPages((page) =>
      api.getPage<GroupWithSessionState>('/groups/mine', {
        params: { page: String(page), pageSize: String(MAX_PAGE_SIZE), sort: 'name' },
      }),
    ),

  /**
   * `GET /group-schedules/mine` (`groups.schedule.list-own`): the ACTIVE slots of
   * every ACTIVE group the caller teaches, in week order (Saturday first). Not paginated.
   */
  schedule: () => api.get<OwnScheduleItem[]>('/group-schedules/mine'),

  /**
   * `GET /sessions/mine` (`sessions.session.list-own`) for ONE business day:
   * the API has no date filter, so pages are read newest first
   * (`sort=-scheduledStart`) until a session of an earlier day appears. The
   * result is every session of that day (`occurrenceDate`, Africa/Cairo).
   */
  sessionsOn: async (date: string): Promise<ClassSession[]> => {
    const found: ClassSession[] = [];
    for (let page = 1; page <= MAX_SESSION_PAGES; page += 1) {
      const { items, meta } = await api.getPage<ClassSession>('/sessions/mine', {
        params: {
          page: String(page),
          pageSize: String(SESSION_PAGE_SIZE),
          sort: '-scheduledStart',
        },
      });
      found.push(...items.filter((session) => session.occurrenceDate === date));
      const reachedEarlierDay = items.some((session) => session.occurrenceDate < date);
      if (reachedEarlierDay || items.length === 0 || page >= meta.totalPages) break;
    }
    return found;
  },

  /**
   * `GET /groups/{id}` (`groups.group.read`): for the Teacher of the group, the
   * full view with `sessionState`; ACTIVE groups only (otherwise 403).
   */
  group: (groupId: string) => api.get<GroupWithSessionState>(`/groups/${segment(groupId)}`),

  /** `GET /groups/{id}/students` (`groups.group.list-students`): the students in the group now. */
  groupStudents: (groupId: string, params: GroupStudentParams) =>
    api.getPage<GroupMember>(`/groups/${segment(groupId)}/students`, {
      params: { page: String(params.page), pageSize: String(params.pageSize), sort: params.sort },
    }),

  /**
   * `GET /group-schedules/{id}/slots` (`groups.schedule.read`): the group's
   * ACTIVE slots, Saturday first, then by start time. Not paginated.
   */
  groupSlots: (groupId: string) =>
    api.get<ScheduleSlot[]>(`/group-schedules/${segment(groupId)}/slots`),

  /**
   * `GET /sessions/groups/{id}` (`sessions.session.read`, PROVISIONAL): the
   * group's sessions, server-paged, sorted and filtered by status.
   */
  groupSessions: (groupId: string, params: GroupSessionParams) =>
    api.getPage<ClassSession>(`/sessions/groups/${segment(groupId)}`, {
      params: {
        page: String(params.page),
        pageSize: String(params.pageSize),
        sort: params.sort,
        ...(params.statuses.length > 0 ? { 'filter[status]': params.statuses.join(',') } : {}),
      },
    }),

  /** `GET /sessions/{id}` (`sessions.session.read`, PROVISIONAL). */
  session: (sessionId: string) => api.get<ClassSession>(`/sessions/${segment(sessionId)}`),

  /**
   * `POST /sessions/{id}/cancel` (`sessions.session.cancel`): the assigned
   * Teacher cancels an OPEN or IN_PROGRESS session with a reason (1–500).
   */
  cancelSession: (sessionId: string, reason: string) =>
    api.post<ClassSession, { reason: string }>(`/sessions/${segment(sessionId)}/cancel`, {
      reason,
    }),

  /**
   * `GET /students/{id}` (`students.student.read`): a Teacher whose group holds
   * the student receives the minimal view.
   */
  student: (studentId: string) => api.get<StudentTeacherView>(`/students/${segment(studentId)}`),

  /** Every student in the group now (all pages): the students the Teacher may mark. */
  groupRoster: (groupId: string) =>
    fetchAllPages((page) =>
      api.getPage<GroupMember>(`/groups/${segment(groupId)}/students`, {
        params: { page: String(page), pageSize: String(MAX_PAGE_SIZE), sort: 'assignedAt' },
      }),
    ),

  /**
   * `GET /attendance/sessions/{id}` (`attendance.session.read`): the Teacher's
   * record and the students' records. Only the Teacher assigned to the session
   * may read it; a student without a record is UNMARKED.
   */
  attendance: (sessionId: string) =>
    api.get<SessionAttendance>(`/attendance/sessions/${segment(sessionId)}`),

  /**
   * `POST /attendance/sessions/{id}/students` (`attendance.student.record`, Smart
   * Guard): 1–200 records with ONE GPS reading, all accepted or all refused.
   */
  recordStudents: (sessionId: string, body: RecordStudentsRequest) =>
    api.post<AttendanceBatchResult, RecordStudentsRequest>(
      `/attendance/sessions/${segment(sessionId)}/students`,
      body,
    ),

  /**
   * `POST /attendance/sessions/{id}/teacher/check-in` (`attendance.teacher.check-in`,
   * Smart Guard): the Teacher's OWN record, PRESENT.
   */
  checkIn: (sessionId: string, body: CheckInRequest) =>
    api.post<AttendanceBatchResult, CheckInRequest>(
      `/attendance/sessions/${segment(sessionId)}/teacher/check-in`,
      body,
    ),
};
