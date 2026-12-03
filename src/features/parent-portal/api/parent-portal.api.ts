import type {
  AttendanceRecord,
  Evaluation,
  HistoryParams,
  StudyKind,
  StudyRecord,
} from '@/features/academics';
import type { ExamSort, StudentExamOutcome } from '@/features/exams';
import type { ScheduleSlot } from '@/features/groups';
import type { Parent } from '@/features/parents';
import type { StudentWithGroup } from '@/features/students';
import { api, fetchAllPages, MAX_PAGE_SIZE, type Paginated } from '@/lib/api';

import type { ExamSchedule, GroupParentView } from '../types/parent-portal.types';

const segment = (id: string) => encodeURIComponent(id);

/**
 * What the Parent reads. `/parents/me` and `/students/mine` take no id: the
 * API derives the Parent record from the access token. The reads by id are
 * granted to the Parent only for their own children and the ACTIVE group that
 * holds one of them now; anything else is `403 ACCESS_DENIED`.
 */
export const parentPortalApi = {
  /**
   * `GET /parents/me` (`parents.parent.read-own`): name, phone, current
   * address and the schools the Parent is linked to now. Read only (V1).
   */
  me: () => api.get<Parent>('/parents/me'),

  /**
   * `GET /students/mine` (`students.student.list-own-children`): the children
   * under the caller's Parent record, every status, each with its current
   * group (`groupId` / `groupName`, null when in none). Every page is read
   * (a Parent has few children), by name.
   */
  children: () =>
    fetchAllPages((page) =>
      api.getPage<StudentWithGroup>('/students/mine', {
        params: { page: String(page), pageSize: String(MAX_PAGE_SIZE), sort: 'fullName' },
      }),
    ),

  /**
   * `GET /students/{id}` (`students.student.read`): one of the caller's own
   * children, full view with the current group. Another student is 403.
   */
  child: (studentId: string) => api.get<StudentWithGroup>(`/students/${segment(studentId)}`),

  /**
   * `GET /groups/{id}` (`groups.group.read`): for the Parent of a student in
   * the group now (ACTIVE groups only), the name and the Teacher's name.
   */
  group: (groupId: string) => api.get<GroupParentView>(`/groups/${segment(groupId)}`),

  /**
   * `GET /group-schedules/{id}/slots` (`groups.schedule.read`): the group's
   * ACTIVE slots, Saturday first, then by start time. Not paginated. Same
   * access as the group.
   */
  groupSlots: (groupId: string) =>
    api.get<ScheduleSlot[]>(`/group-schedules/${segment(groupId)}/slots`),

  /**
   * `GET /attendance/students/{id}` (`attendance.student.read`; PARENT: own
   * children only): one page of the child's attendance records, by the
   * session's start (`sort=-scheduledStart` newest first, the default, or
   * `scheduledStart`).
   */
  childAttendance: (
    studentId: string,
    params: HistoryParams,
  ): Promise<Paginated<AttendanceRecord>> =>
    api.getPage<AttendanceRecord>(`/attendance/students/${segment(studentId)}`, {
      params: { page: String(params.page), pageSize: String(params.pageSize), sort: params.sort },
    }),

  /**
   * `GET /memorization/students/{id}/records` (`memorization.student.read`) or
   * `GET /revision/students/{id}/records` (`revision.student.read`); PARENT:
   * own children only. One page of the child's records, by the session's start
   * (`-scheduledStart` newest first, the default, or `scheduledStart`). Each
   * record keeps its range as the API calculated it and `matchesAssignment`.
   */
  childStudy: (
    kind: StudyKind,
    studentId: string,
    params: HistoryParams,
  ): Promise<Paginated<StudyRecord>> =>
    api.getPage<StudyRecord>(`/${kind}/students/${segment(studentId)}/records`, {
      params: { page: String(params.page), pageSize: String(params.pageSize), sort: params.sort },
    }),

  /**
   * `GET /evaluations/students/{id}` (`evaluation.student.read`; PARENT: own
   * children only): one page of the child's evaluations (current scores and
   * the note), by the session's start. A Parent never receives earlier values.
   */
  childEvaluations: (studentId: string, params: HistoryParams): Promise<Paginated<Evaluation>> =>
    api.getPage<Evaluation>(`/evaluations/students/${segment(studentId)}`, {
      params: { page: String(params.page), pageSize: String(params.pageSize), sort: params.sort },
    }),

  /**
   * `GET /exams/students/{id}` (`exam.student.read`; PARENT: own children
   * only): one page of the child's recorded results and absences, by the
   * exam's start (`-startAt` newest first, the default, or `startAt`).
   * Pending exams are never listed.
   */
  childExams: (
    studentId: string,
    page: number,
    pageSize: number,
    sort: ExamSort,
  ): Promise<Paginated<StudentExamOutcome>> =>
    api.getPage<StudentExamOutcome>(`/exams/students/${segment(studentId)}`, {
      params: { page: String(page), pageSize: String(pageSize), sort },
    }),

  /**
   * `GET /exams/schedule` (`exam.schedule.read`, PARENT only): one page of
   * the scheduled exams of the schools where the caller has children (never
   * a draft), by start (`-startAt`, the default, or `startAt`).
   */
  examSchedule: (
    page: number,
    pageSize: number,
    sort: ExamSort,
  ): Promise<Paginated<ExamSchedule>> =>
    api.getPage<ExamSchedule>('/exams/schedule', {
      params: { page: String(page), pageSize: String(pageSize), sort },
    }),
};
