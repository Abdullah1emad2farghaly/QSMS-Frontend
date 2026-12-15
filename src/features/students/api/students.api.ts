import { api, fetchAllPages, MAX_PAGE_SIZE } from '@/lib/api';

import type {
  RegisterStudentRequest,
  Student,
  StudentHistoryEntry,
  StudentListParams,
  StudentRegistration,
  StudentTransition,
  StudentWithGroup,
  UpdateStudentRequest,
} from '../types/student.types';

const studentPath = (studentId: string) => `/students/${encodeURIComponent(studentId)}`;

/** Query string of `GET /students/schools/{schoolId}`: only documented parameters, and only when set. */
export function toStudentListQuery(params: StudentListParams): Record<string, string> {
  const query: Record<string, string> = {
    page: String(params.page),
    pageSize: String(params.pageSize),
    sort: params.sort,
  };
  if (params.statuses.length > 0) query['filter[status]'] = params.statuses.join(',');
  if (params.search.trim() !== '') query.search = params.search.trim();
  return query;
}

/**
 * Students for the School Manager (Swagger tag "Students"; SCHOOL_MANAGER of
 * the student's school, checked by the API from server data). The school id
 * sent is always the session's active school.
 */
export const studentsApi = {
  /** `GET /students/schools/{schoolId}`: every status unless filtered; `search` by name (0.86.0). */
  list: (schoolId: string, params: StudentListParams) =>
    api.getPage<StudentWithGroup>(`/students/schools/${encodeURIComponent(schoolId)}`, {
      params: toStudentListQuery(params),
    }),

  /**
   * Every ACTIVE student of the school, for choosing one (the API has no
   * search: all pages of `filter[status]=ACTIVE`, then filtered locally).
   */
  allActive: (schoolId: string) =>
    fetchAllPages((page) =>
      api.getPage<StudentWithGroup>(`/students/schools/${encodeURIComponent(schoolId)}`, {
        params: {
          page: String(page),
          pageSize: String(MAX_PAGE_SIZE),
          sort: 'fullName',
          'filter[status]': 'ACTIVE',
        },
      }),
    ),

  /** `GET /students/{id}` */
  get: (studentId: string) => api.get<StudentWithGroup>(studentPath(studentId)),

  /**
   * `POST /students` (0.88.0): registers an ACTIVE student with the Parent's
   * phone; the API finds the Parent by it (and links them to the school) or
   * creates their account. All or nothing.
   */
  register: (body: RegisterStudentRequest) =>
    api.post<StudentRegistration, RegisterStudentRequest>('/students', body),

  /**
   * `PATCH /students/{id}`: name, gender, join date and/or National ID (with a
   * reason); the Parent and the school never change.
   */
  update: (studentId: string, body: UpdateStudentRequest) =>
    api.patch<Student, UpdateStudentRequest>(studentPath(studentId), body),

  /** `GET /students/{id}/history`: oldest first. */
  history: (studentId: string) =>
    api.get<StudentHistoryEntry[]>(`${studentPath(studentId)}/history`),

  /** `POST /students/{id}/deactivate` · `/reactivate` · `/archive`, with an optional reason. */
  transition: (studentId: string, transition: StudentTransition, reason: string | null) =>
    api.post<Student, { reason: string | null }>(`${studentPath(studentId)}/${transition}`, {
      reason,
    }),
};
