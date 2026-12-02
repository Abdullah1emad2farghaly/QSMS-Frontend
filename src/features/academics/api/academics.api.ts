import { api } from '@/lib/api';

import type {
  AttendanceBatchResult,
  AttendanceMarkRequest,
  AttendanceRecord,
  Evaluation,
  HistoryParams,
  SessionAttendance,
  SessionEvaluations,
  SessionStudy,
  StudyKind,
  StudyRecord,
} from '../types/academics.types';

const id = (value: string) => encodeURIComponent(value);
const historyQuery = (params: HistoryParams) => ({
  page: String(params.page),
  pageSize: String(params.pageSize),
  sort: params.sort,
});

/**
 * Attendance (Swagger tag "Attendance"). The School Manager reads a session's
 * and a student's attendance, and records or corrects ONE subject at a time
 * (`attendance.record.correct`). Recording a whole class and the Teacher's
 * check-in are TEACHER operations, not offered here.
 */
export const attendanceApi = {
  /** `GET /attendance/sessions/{id}`: the Teacher's record and the students' records. */
  session: (sessionId: string) =>
    api.get<SessionAttendance>(`/attendance/sessions/${id(sessionId)}`),

  /** `GET /attendance/students/{id}`: newest session first by default. */
  student: (studentId: string, params: HistoryParams) =>
    api.getPage<AttendanceRecord>(`/attendance/students/${id(studentId)}`, {
      params: historyQuery(params),
    }),

  /** `PUT /attendance/sessions/{id}/teacher`: record or correct the session's Teacher. */
  markTeacher: (sessionId: string, body: AttendanceMarkRequest) =>
    api.put<AttendanceBatchResult, AttendanceMarkRequest>(
      `/attendance/sessions/${id(sessionId)}/teacher`,
      body,
    ),

  /** `PUT /attendance/sessions/{id}/students/{studentId}`: record or correct one student. */
  markStudent: (sessionId: string, studentId: string, body: AttendanceMarkRequest) =>
    api.put<AttendanceBatchResult, AttendanceMarkRequest>(
      `/attendance/sessions/${id(sessionId)}/students/${id(studentId)}`,
      body,
    ),
};

/**
 * Memorization and revision (Swagger tags "Memorization" and "Revision"),
 * read-only for the School Manager: assignments and records are the
 * Teacher's (`*.assignment.manage`, `*.record.*` are TEACHER only).
 */
export const studyApi = {
  /** `GET /memorization/sessions/{id}` · `GET /revision/sessions/{id}` */
  session: (kind: StudyKind, sessionId: string) =>
    api.get<SessionStudy>(`/${kind}/sessions/${id(sessionId)}`),

  /** `GET /memorization/students/{id}/records` · `GET /revision/students/{id}/records` */
  student: (kind: StudyKind, studentId: string, params: HistoryParams) =>
    api.getPage<StudyRecord>(`/${kind}/students/${id(studentId)}/records`, {
      params: historyQuery(params),
    }),
};

/** Evaluations (Swagger tag "Evaluations"), read-only for the School Manager. */
export const evaluationsApi = {
  /** `GET /evaluations/sessions/{id}`: only students with an evaluation. */
  session: (sessionId: string) =>
    api.get<SessionEvaluations>(`/evaluations/sessions/${id(sessionId)}`),

  /** `GET /evaluations/students/{id}`: newest session first by default. */
  student: (studentId: string, params: HistoryParams) =>
    api.getPage<Evaluation>(`/evaluations/students/${id(studentId)}`, {
      params: historyQuery(params),
    }),
};
