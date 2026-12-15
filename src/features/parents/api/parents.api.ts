import { api, fetchAllPages, MAX_PAGE_SIZE } from '@/lib/api';

import type {
  Parent,
  ParentChild,
  ParentListParams,
  ParentPasswordReset,
  ParentSchoolLink,
  ParentWithChildrenCount,
  UpdateParentAccountRequest,
} from '../types/parent.types';

const parentPath = (parentId: string) => `/parents/${encodeURIComponent(parentId)}`;
const schoolParentsPath = (schoolId: string) => `/parents/schools/${encodeURIComponent(schoolId)}`;

/** The query with `search` only when there is one (the API rejects unknown or empty noise). */
const withSearch = (query: Record<string, string>, search: string) =>
  search.trim() === '' ? query : { ...query, search: search.trim() };

/**
 * Parents for the School Manager (Swagger tag "Parents"; every operation is
 * SCHOOL_MANAGER only and scoped by the API to schools the caller manages).
 * The school id sent is always the session's active school. Since 0.88.0 there
 * is no Parent registration: a Parent is found, linked or created by
 * `POST /students` (the students feature).
 */
export const parentsApi = {
  /**
   * `GET /parents/schools/{schoolId}`: Parents with an ACTIVE link to the
   * school, each with `childrenCount`; `search` by name or part of the phone.
   */
  list: (schoolId: string, params: ParentListParams) =>
    api.getPage<ParentWithChildrenCount>(schoolParentsPath(schoolId), {
      params: withSearch(
        { page: String(params.page), pageSize: String(params.pageSize), sort: params.sort },
        params.search,
      ),
    }),

  /**
   * The school's Parents whose phone contains these digits (`search`, 0.86.0;
   * 3 digits or more): to find the Parent of a phone typed in a form. One page.
   */
  findByPhone: (schoolId: string, digits: string) =>
    api.getPage<ParentWithChildrenCount>(schoolParentsPath(schoolId), {
      params: { page: '1', pageSize: '10', sort: '-createdAt', search: digits },
    }),

  /** Every Parent of the school, for choosing one (the API has no search: all pages, then filtered locally). */
  all: (schoolId: string) =>
    fetchAllPages((page) =>
      api.getPage<ParentWithChildrenCount>(schoolParentsPath(schoolId), {
        params: { page: String(page), pageSize: String(MAX_PAGE_SIZE), sort: '-createdAt' },
      }),
    ),

  /** `GET /parents/{id}` */
  get: (parentId: string) => api.get<Parent>(parentPath(parentId)),

  /** `PATCH /parents/{id}`: only the free-text locality; `null` clears it. */
  updateLocality: (parentId: string, villageName: string | null) =>
    api.patch<Parent, { villageName: string | null }>(parentPath(parentId), { villageName }),

  /**
   * `PATCH /parents/{id}` with the account's name and/or phone (refused for an
   * account with another role, or shared with schools the caller does not manage).
   */
  updateAccount: (parentId: string, body: UpdateParentAccountRequest) =>
    api.patch<Parent, UpdateParentAccountRequest>(parentPath(parentId), body),

  /** `POST /parents/{id}/reset-password` (no body): a NEW temporary password, returned once. */
  resetPassword: (parentId: string) =>
    api.post<ParentPasswordReset>(`${parentPath(parentId)}/reset-password`),

  /** `DELETE /parents/{id}/schools/{schoolId}`: ends the link to THIS school (refused while it has students here). */
  unlink: (parentId: string, schoolId: string) =>
    api.delete<ParentSchoolLink>(`${parentPath(parentId)}/schools/${encodeURIComponent(schoolId)}`),

  /**
   * `GET /students/parents/{parentId}`: the Parent's children in the schools
   * the caller manages (a short list: every page is loaded). The caller keeps
   * only those of the active school.
   */
  children: (parentId: string) =>
    fetchAllPages((page) =>
      api.getPage<ParentChild>(`/students/parents/${encodeURIComponent(parentId)}`, {
        params: { page: String(page), pageSize: String(MAX_PAGE_SIZE), sort: 'fullName' },
      }),
    ),
};
