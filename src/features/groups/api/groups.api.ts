import { api, fetchAllPages, MAX_PAGE_SIZE } from '@/lib/api';

import type {
  CreateGroupRequest,
  Group,
  GroupAssignment,
  GroupHistoryEntry,
  GroupListParams,
  GroupListScope,
  GroupMember,
  GroupWithSessionState,
  MemberListParams,
  UpdateGroupRequest,
} from '../types/group.types';

const groupPath = (groupId: string) => `/groups/${encodeURIComponent(groupId)}`;
const schoolGroupsPath = (schoolId: string) => `/groups/schools/${encodeURIComponent(schoolId)}`;

/** Query string of `GET /groups/schools/{schoolId}`: only documented parameters, and only when set. */
export function toGroupListQuery(params: GroupListParams): Record<string, string> {
  const query: Record<string, string> = {
    page: String(params.page),
    pageSize: String(params.pageSize),
    sort: params.sort,
  };
  if (params.statuses.length > 0) query['filter[status]'] = params.statuses.join(',');
  return query;
}

/**
 * Groups for the School Manager (Swagger tag "Groups"; every operation used
 * here authorizes SCHOOL_MANAGER, scoped by the API to the group's school).
 * The school id sent is always the session's active school.
 */
export const groupsApi = {
  /** `GET /groups/schools/{schoolId}` (no search in the API). */
  list: (schoolId: string, params: GroupListParams) =>
    api.getPage<GroupWithSessionState>(schoolGroupsPath(schoolId), {
      params: toGroupListQuery(params),
    }),

  /**
   * Every group of the school with the given status filter and sort, every
   * page. The API cannot filter by `sessionState`, so the list filtered by it
   * is computed from all the groups.
   */
  every: (schoolId: string, scope: GroupListScope) =>
    fetchAllPages((page) =>
      api.getPage<GroupWithSessionState>(schoolGroupsPath(schoolId), {
        params: toGroupListQuery({ ...scope, page, pageSize: MAX_PAGE_SIZE }),
      }),
    ),

  /** Every ACTIVE group of the school (to choose a move target). */
  allActive: (schoolId: string) =>
    fetchAllPages((page) =>
      api.getPage<GroupWithSessionState>(schoolGroupsPath(schoolId), {
        params: {
          page: String(page),
          pageSize: String(MAX_PAGE_SIZE),
          sort: 'name',
          'filter[status]': 'ACTIVE',
        },
      }),
    ),

  /** `GET /groups/{id}` */
  get: (groupId: string) => api.get<Group>(groupPath(groupId)),

  /** `POST /groups`: creates an ACTIVE group in the school named in the body. */
  create: (body: CreateGroupRequest) => api.post<Group, CreateGroupRequest>('/groups', body),

  /** `PATCH /groups/{id}`: name, learning mode, progression, starting surah (ACTIVE groups only). */
  update: (groupId: string, body: UpdateGroupRequest) =>
    api.patch<Group, UpdateGroupRequest>(groupPath(groupId), body),

  /** `POST /groups/{id}/archive` with an optional reason: final; every student is unassigned. */
  archive: (groupId: string, reason: string | null) =>
    api.post<Group, { reason: string | null }>(`${groupPath(groupId)}/archive`, { reason }),

  /** `PUT /groups/{id}/teacher`: sets the group's ONE Teacher (a new one is checked against the schedule). */
  assignTeacher: (groupId: string, teacherId: string) =>
    api.put<Group, { teacherId: string }>(`${groupPath(groupId)}/teacher`, { teacherId }),

  /** `DELETE /groups/{id}/teacher`: the group may be without a Teacher for a while. */
  removeTeacher: (groupId: string) => api.delete<Group>(`${groupPath(groupId)}/teacher`),

  /** `GET /groups/{id}/history`: oldest first. */
  history: (groupId: string) => api.get<GroupHistoryEntry[]>(`${groupPath(groupId)}/history`),

  /** `GET /groups/{id}/students`: the students in the group now. */
  members: (groupId: string, params: MemberListParams) =>
    api.getPage<GroupMember>(`${groupPath(groupId)}/students`, {
      params: { page: String(params.page), pageSize: String(params.pageSize), sort: params.sort },
    }),

  /** Every student currently in the group (every page, in joining order). */
  allMembers: (groupId: string) =>
    fetchAllPages((page) =>
      api.getPage<GroupMember>(`${groupPath(groupId)}/students`, {
        params: { page: String(page), pageSize: String(MAX_PAGE_SIZE), sort: 'assignedAt' },
      }),
    ),

  /** `POST /groups/{id}/students`: an ACTIVE student of the school, not in any group yet. */
  addMember: (groupId: string, studentId: string) =>
    api.post<GroupMember, { studentId: string }>(`${groupPath(groupId)}/students`, { studentId }),

  /** `DELETE /groups/{id}/students/{studentId}`: ends the period (reason MANUAL). 204. */
  removeMember: (groupId: string, studentId: string) =>
    api.deleteNoContent(`${groupPath(groupId)}/students/${encodeURIComponent(studentId)}`),

  /** `POST /groups/{id}/students/{studentId}/move`: to ANOTHER ACTIVE group of the same school, in one transaction. */
  moveMember: (groupId: string, studentId: string, targetGroupId: string, reason: string) =>
    api.post<GroupMember, { targetGroupId: string; reason: string }>(
      `${groupPath(groupId)}/students/${encodeURIComponent(studentId)}/move`,
      { targetGroupId, reason },
    ),

  /** `GET /groups/students/{studentId}/assignments`: every period of the student in a group, oldest first. */
  assignments: (studentId: string) =>
    api.get<GroupAssignment[]>(`/groups/students/${encodeURIComponent(studentId)}/assignments`),
};
