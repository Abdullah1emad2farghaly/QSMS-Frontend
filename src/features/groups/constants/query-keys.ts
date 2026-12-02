import type {
  GroupListParams,
  GroupListScope,
  MemberListParams,
  SessionListParams,
} from '../types/group.types';

/**
 * Every key starts with the ACTIVE school id, so groups of two schools never
 * share a cache entry (switching also clears the whole cache). Everything about
 * one group sits under its `detail` key, so it can be refreshed at once.
 */
export const groupKeys = {
  all: (schoolId: string) => ['groups', schoolId] as const,
  lists: (schoolId: string) => ['groups', schoolId, 'list'] as const,
  list: (schoolId: string, params: GroupListParams) =>
    ['groups', schoolId, 'list', params] as const,
  /** Every group for a status filter and sort (filtered by session state here). */
  every: (schoolId: string, scope: GroupListScope) =>
    ['groups', schoolId, 'list', 'every', scope] as const,
  /** Every ACTIVE group of the school (move targets). */
  activeEveryone: (schoolId: string) => ['groups', schoolId, 'active-everyone'] as const,
  detail: (schoolId: string, groupId: string) => ['groups', schoolId, 'detail', groupId] as const,
  history: (schoolId: string, groupId: string) =>
    ['groups', schoolId, 'detail', groupId, 'history'] as const,
  members: (schoolId: string, groupId: string) =>
    ['groups', schoolId, 'detail', groupId, 'members'] as const,
  memberPage: (schoolId: string, groupId: string, params: MemberListParams) =>
    ['groups', schoolId, 'detail', groupId, 'members', params] as const,
  /** Every current member (the attendance roster of a session). */
  allMembers: (schoolId: string, groupId: string) =>
    ['groups', schoolId, 'detail', groupId, 'members', 'all'] as const,
  slots: (schoolId: string, groupId: string) =>
    ['groups', schoolId, 'detail', groupId, 'slots'] as const,
  slotHistory: (schoolId: string, groupId: string) =>
    ['groups', schoolId, 'detail', groupId, 'slots', 'history'] as const,
  sessions: (schoolId: string, groupId: string) =>
    ['groups', schoolId, 'detail', groupId, 'sessions'] as const,
  sessionPage: (schoolId: string, groupId: string, params: SessionListParams) =>
    ['groups', schoolId, 'detail', groupId, 'sessions', params] as const,
  session: (schoolId: string, groupId: string, sessionId: string) =>
    ['groups', schoolId, 'detail', groupId, 'sessions', 'one', sessionId] as const,
  /** A student's periods in groups (a student belongs to ONE school). */
  assignments: (schoolId: string, studentId: string) =>
    ['groups', schoolId, 'assignments', studentId] as const,
};
