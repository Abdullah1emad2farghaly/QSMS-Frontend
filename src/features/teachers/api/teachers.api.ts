import { api, fetchAllPages, MAX_PAGE_SIZE } from '@/lib/api';

import type {
  RegisterTeacherRequest,
  SchoolTeacher,
  Teacher,
  TeacherGroup,
  TeacherListParams,
  TeacherRegistration,
  TeacherSchoolLink,
} from '../types/teacher.types';

const teacherPath = (teacherId: string) => `/teachers/${encodeURIComponent(teacherId)}`;

/**
 * Teachers for the School Manager (Swagger tag "Teachers"; every operation
 * used here is SCHOOL_MANAGER only and scoped by the API to schools the caller
 * manages). The school id sent is always the session's active school.
 */
export const teachersApi = {
  /** `GET /teachers/schools/{schoolId}`: Teachers with an ACTIVE link, each with `groupsCount` (no search in the API). */
  list: (schoolId: string, params: TeacherListParams) =>
    api.getPage<SchoolTeacher>(`/teachers/schools/${encodeURIComponent(schoolId)}`, {
      params: { page: String(params.page), pageSize: String(params.pageSize), sort: params.sort },
    }),

  /** Every Teacher of the school, for choosing one (the API has no search: all pages, then filtered locally). */
  all: (schoolId: string) =>
    fetchAllPages((page) =>
      api.getPage<SchoolTeacher>(`/teachers/schools/${encodeURIComponent(schoolId)}`, {
        params: { page: String(page), pageSize: String(MAX_PAGE_SIZE), sort: '-createdAt' },
      }),
    ),

  /**
   * `GET /groups/teacher/{id}` (SCHOOL_MANAGER): every group of the Teacher,
   * ACTIVE and ARCHIVED, sorted by name, every page. The API returns the
   * groups of every school the caller manages; the caller keeps the active one.
   */
  groups: (teacherId: string) =>
    fetchAllPages((page) =>
      api.getPage<TeacherGroup>(`/groups/teacher/${encodeURIComponent(teacherId)}`, {
        params: {
          page: String(page),
          pageSize: String(MAX_PAGE_SIZE),
          sort: 'name',
          'filter[status]': 'ACTIVE,ARCHIVED',
        },
      }),
    ),

  /** `GET /teachers/{id}` */
  get: (teacherId: string) => api.get<Teacher>(teacherPath(teacherId)),

  /** `POST /teachers`: registers (or reuses by name) and links to the school. The password is never returned. */
  register: (body: RegisterTeacherRequest) =>
    api.post<TeacherRegistration, RegisterTeacherRequest>('/teachers', body),

  /** `DELETE /teachers/{id}/schools/{schoolId}`: ends the link to THIS school (refused while it has groups here). */
  unlink: (teacherId: string, schoolId: string) =>
    api.delete<TeacherSchoolLink>(
      `${teacherPath(teacherId)}/schools/${encodeURIComponent(schoolId)}`,
    ),
};
