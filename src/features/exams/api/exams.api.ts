import { api } from '@/lib/api';

import type {
  CreateExamRequest,
  Exam,
  ExamListParams,
  ExamPendingGroup,
  ExamPendingStudent,
  ExamResults,
  ExamSort,
  StudentExamOutcome,
  UpdateExamRequest,
} from '../types/exam.types';

const examPath = (examId: string) => `/exams/${encodeURIComponent(examId)}`;

/** Query string of `GET /exams/schools/{schoolId}`: only documented parameters. */
export function toExamListQuery(params: ExamListParams): Record<string, string> {
  const query: Record<string, string> = {
    page: String(params.page),
    pageSize: String(params.pageSize),
    sort: params.sort,
  };
  if (params.statuses.length > 0) query.status = params.statuses.join(',');
  return query;
}

/**
 * Exams for the School Manager (Swagger tag "Exams", Module 30). Every
 * operation here authorizes SCHOOL_MANAGER of the exam's school. Recording a
 * result (`POST /exams/{id}/results`) is an assigned examiner's (TEACHER) and
 * is not offered. The school id sent is always the session's active school.
 */
export const examsApi = {
  /** `GET /exams/schools/{schoolId}`: drafts included, newest start first by default. */
  list: (schoolId: string, params: ExamListParams) =>
    api.getPage<Exam>(`/exams/schools/${encodeURIComponent(schoolId)}`, {
      params: toExamListQuery(params),
    }),

  /** `POST /exams`: a new DRAFT. */
  create: (body: CreateExamRequest) => api.post<Exam, CreateExamRequest>('/exams', body),

  /** `GET /exams/{id}`: configuration, targets and current examiners. */
  get: (examId: string) => api.get<Exam>(examPath(examId)),

  /** `PATCH /exams/{id}`: DRAFT or SCHEDULED only. */
  update: (examId: string, body: UpdateExamRequest) =>
    api.patch<Exam, UpdateExamRequest>(examPath(examId), body),

  /** `DELETE /exams/{id}` (204): DRAFT or SCHEDULED only; separate from cancelling. */
  remove: (examId: string) => api.deleteNoContent(examPath(examId)),

  /** `POST /exams/{id}/schedule` · `/cancel` · `/complete` · `/end` */
  transition: (examId: string, action: ExamTransition) =>
    api.post<Exam>(`${examPath(examId)}/${action}`),

  /** `PUT /exams/{id}/end-time`: STARTED only; strictly in the future, never cleared. */
  changeEndTime: (examId: string, endAt: string) =>
    api.put<Exam, { endAt: string }>(`${examPath(examId)}/end-time`, { endAt }),

  /** `POST /exams/{id}/examiners`: a Teacher of the exam's school, until ENDED. */
  addExaminer: (examId: string, teacherId: string) =>
    api.post<Exam, { teacherId: string }>(`${examPath(examId)}/examiners`, { teacherId }),

  /** `DELETE /exams/{id}/examiners/{teacherId}`: answers the exam. */
  removeExaminer: (examId: string, teacherId: string) =>
    api.delete<Exam>(`${examPath(examId)}/examiners/${encodeURIComponent(teacherId)}`),

  /** `GET /exams/{id}/groups`: targets with pending counts (live before STARTED, frozen after). */
  groups: (examId: string) => api.get<ExamPendingGroup[]>(`${examPath(examId)}/groups`),

  /** `GET /exams/{id}/groups/{groupId}/students`: ONE group's students not examined yet. */
  pendingStudents: (examId: string, groupId: string, page: number, pageSize: number) =>
    api.getPage<ExamPendingStudent>(
      `${examPath(examId)}/groups/${encodeURIComponent(groupId)}/students`,
      { params: { page: String(page), pageSize: String(pageSize) } },
    ),

  /**
   * `POST /exams/{id}/approve-results` (0.83.0): approves the results of the
   * WHOLE exam, once, after it COMPLETED (or ENDED). Parents are then told
   * their child's final total (or the absence). No result changes.
   */
  approveResults: (examId: string) => api.post<Exam>(`${examPath(examId)}/approve-results`),

  /** `GET /exams/{id}/results`: every recorded result and the students marked ABSENT. */
  results: (examId: string) => api.get<ExamResults>(`${examPath(examId)}/results`),

  /** `GET /exams/students/{id}`: a student's recorded results and absences, newest first. */
  student: (studentId: string, page: number, pageSize: number, sort: ExamSort) =>
    api.getPage<StudentExamOutcome>(`/exams/students/${encodeURIComponent(studentId)}`, {
      params: { page: String(page), pageSize: String(pageSize), sort },
    }),
};

export type ExamTransition = 'schedule' | 'cancel' | 'complete' | 'end';
