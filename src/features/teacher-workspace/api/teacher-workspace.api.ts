import type {
  AttendanceBatchResult,
  QuranRange,
  RevisionRange,
  SessionAttendance,
  SessionEvaluations,
  SessionStudy,
  StudyAssignment,
  StudyRecord,
} from '@/features/academics';
import type {
  ClassSession,
  GroupMember,
  GroupWithSessionState,
  ScheduleSlot,
} from '@/features/groups';
import type { Exam, ExamPendingGroup, ExamPendingStudent } from '@/features/exams';
import type { QuranAyah } from '@/features/quran';
import type { Teacher } from '@/features/teachers';
import { api, fetchAllPages, MAX_PAGE_SIZE } from '@/lib/api';

import type {
  CheckInRequest,
  CorrectMemorizationRequest,
  CorrectRevisionRequest,
  DefineAssignmentRequest,
  DefineRevisionAssignmentRequest,
  EvaluationBatchResult,
  ExamResultReceipt,
  MemorizationCorrectionResult,
  RangeRequest,
  RecordEvaluationsRequest,
  RecordMemorizationRequest,
  RecordRevisionRequest,
  RevisionCorrectionResult,
  RevisionRangeRequest,
  GroupSessionParams,
  GroupStudentParams,
  OwnScheduleItem,
  RecordStudentsRequest,
  StudentTeacherView,
  SubmitExamResultRequest,
} from '../types/teacher-workspace.types';

const segment = (id: string) => encodeURIComponent(id);

/** An exam group's pending students, one page at a time. */
export const EXAM_STUDENTS_PAGE_SIZE = 50;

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

  /**
   * `GET /memorization/sessions/{id}` (`memorization.session.read`): what was
   * scheduled for the session, what its Teacher set during it for the next
   * one, and its records. Only the Teacher assigned to the session.
   */
  memorization: (sessionId: string) =>
    api.get<SessionStudy>(`/memorization/sessions/${segment(sessionId)}`),

  /**
   * `POST /memorization/sessions/{id}/assignments` (`memorization.assignment.manage`):
   * the NEXT session's assignment, defined while this one is IN_PROGRESS. No GPS.
   */
  defineMemorizationAssignment: (sessionId: string, body: DefineAssignmentRequest) =>
    api.post<StudyAssignment, DefineAssignmentRequest>(
      `/memorization/sessions/${segment(sessionId)}/assignments`,
      body,
    ),

  /** `PUT /memorization/assignments/{id}`: a new range, while the defining session is IN_PROGRESS. */
  changeMemorizationAssignment: (assignmentId: string, range: RangeRequest) =>
    api.put<StudyAssignment, { range: RangeRequest }>(
      `/memorization/assignments/${segment(assignmentId)}`,
      { range },
    ),

  /** `POST /memorization/assignments/{id}/cancel`: kept as CANCELLED, while the defining session is IN_PROGRESS. */
  cancelMemorizationAssignment: (assignmentId: string) =>
    api.post<StudyAssignment>(`/memorization/assignments/${segment(assignmentId)}/cancel`),

  /**
   * `POST /memorization/sessions/{id}/records` (`memorization.record.record`,
   * Smart Guard): 1–200 records with ONE GPS reading, all accepted or all refused.
   * The answer lists the records created (`MemorizationBatchResult.results`).
   */
  recordMemorization: (sessionId: string, body: RecordMemorizationRequest) =>
    api.post<{ sessionId: string; results: StudyRecord<QuranRange>[] }, RecordMemorizationRequest>(
      `/memorization/sessions/${segment(sessionId)}/records`,
      body,
    ),

  /**
   * `PUT /memorization/records/{id}` (`memorization.record.correct`, Smart Guard):
   * a new range for a record, only during the session it was created in.
   */
  correctMemorization: (recordId: string, body: CorrectMemorizationRequest) =>
    api.put<MemorizationCorrectionResult, CorrectMemorizationRequest>(
      `/memorization/records/${segment(recordId)}`,
      body,
    ),

  /**
   * `GET /revision/sessions/{id}` (`revision.session.read`): what was scheduled
   * for the session, what its Teacher set during it for the next one, and its
   * records. Only the Teacher assigned to the session.
   */
  revision: (sessionId: string) =>
    api.get<SessionStudy<RevisionRange>>(`/revision/sessions/${segment(sessionId)}`),

  /**
   * `POST /revision/sessions/{id}/assignments` (`revision.assignment.manage`):
   * the NEXT session's assignment, defined while this one is IN_PROGRESS. No GPS.
   */
  defineRevisionAssignment: (sessionId: string, body: DefineRevisionAssignmentRequest) =>
    api.post<StudyAssignment<RevisionRange>, DefineRevisionAssignmentRequest>(
      `/revision/sessions/${segment(sessionId)}/assignments`,
      body,
    ),

  /** `PUT /revision/assignments/{id}`: a new range, while the defining session is IN_PROGRESS. */
  changeRevisionAssignment: (assignmentId: string, range: RevisionRangeRequest) =>
    api.put<StudyAssignment<RevisionRange>, { range: RevisionRangeRequest }>(
      `/revision/assignments/${segment(assignmentId)}`,
      { range },
    ),

  /** `POST /revision/assignments/{id}/cancel`: kept as CANCELLED, while the defining session is IN_PROGRESS. */
  cancelRevisionAssignment: (assignmentId: string) =>
    api.post<StudyAssignment<RevisionRange>>(
      `/revision/assignments/${segment(assignmentId)}/cancel`,
    ),

  /**
   * `POST /revision/sessions/{id}/records` (Smart Guard): 1–200 records with
   * ONE GPS reading, all accepted or all refused (`RevisionBatchResult`).
   */
  recordRevision: (sessionId: string, body: RecordRevisionRequest) =>
    api.post<
      {
        sessionId: string;
        results: { studentId: string; outcome: 'RECORDED'; record: StudyRecord<RevisionRange> }[];
      },
      RecordRevisionRequest
    >(`/revision/sessions/${segment(sessionId)}/records`, body),

  /**
   * `PUT /revision/records/{id}` (Smart Guard): a new range for a record, only
   * during the session it was created in.
   */
  correctRevision: (recordId: string, body: CorrectRevisionRequest) =>
    api.put<RevisionCorrectionResult, CorrectRevisionRequest>(
      `/revision/records/${segment(recordId)}`,
      body,
    ),

  /**
   * `GET /evaluations/sessions/{id}` (`evaluation.session.read`): the
   * evaluations recorded for the session (only students that have one). Only
   * the Teacher assigned to the session.
   */
  evaluations: (sessionId: string) =>
    api.get<SessionEvaluations>(`/evaluations/sessions/${segment(sessionId)}`),

  /**
   * `POST /evaluations/sessions/{id}/records` (`evaluation.record.record`, Smart
   * Guard): creates missing evaluations and modifies scores, 1–200 students
   * with ONE GPS reading, all accepted or all refused.
   */
  recordEvaluations: (sessionId: string, body: RecordEvaluationsRequest) =>
    api.post<EvaluationBatchResult, RecordEvaluationsRequest>(
      `/evaluations/sessions/${segment(sessionId)}/records`,
      body,
    ),

  /**
   * `GET /exams/assigned` (`exam.assigned.read`): the exams the caller is
   * CURRENTLY an examiner of, SCHEDULED, STARTED or COMPLETED, in every school.
   * Every page is read (an examiner has few); the hooks keep the active school.
   */
  assignedExams: () =>
    fetchAllPages((page) =>
      api.getPage<Exam>('/exams/assigned', {
        params: { page: String(page), pageSize: String(MAX_PAGE_SIZE), sort: '-startAt' },
      }),
    ),

  /** `GET /exams/{id}` (`exam.exam.read`): only while the caller is an assigned examiner. */
  exam: (examId: string) => api.get<Exam>(`/exams/${segment(examId)}`),

  /** `GET /exams/{id}/groups`: the target groups with how many students are still pending. */
  examGroups: (examId: string) => api.get<ExamPendingGroup[]>(`/exams/${segment(examId)}/groups`),

  /** `GET /exams/{id}/groups/{groupId}/students`: ONE group's students not examined yet. */
  examPendingStudents: (examId: string, groupId: string, page: number) =>
    api.getPage<ExamPendingStudent>(
      `/exams/${segment(examId)}/groups/${segment(groupId)}/students`,
      { params: { page: String(page), pageSize: String(EXAM_STUDENTS_PAGE_SIZE) } },
    ),

  /**
   * `POST /exams/{id}/results` (`exam.result.record`, Smart Guard): ONE
   * student's result, every question in order, atomic. Never edited afterwards.
   */
  submitExamResult: (examId: string, body: SubmitExamResultRequest) =>
    api.post<ExamResultReceipt, SubmitExamResultRequest>(`/exams/${segment(examId)}/results`, body),

  /**
   * `GET /memorization/ayahs` or `GET /revision/ayahs` (`quran.structure.read`):
   * the Quran's ayahs in canonical order, 100 at a time, for choosing where a
   * memorization or revision range starts. Block `n` holds global positions
   * 100·(n−1)+1 to 100·n.
   */
  selectionAyahs: (kind: 'memorization' | 'revision', block: number) =>
    api.getPage<QuranAyah>(`/${kind}/ayahs`, {
      params: { page: String(block), pageSize: String(MAX_PAGE_SIZE), sort: 'globalPosition' },
    }),
};
