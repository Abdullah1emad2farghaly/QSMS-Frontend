import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';

import { parentKeys } from '@/features/parents';
import { activeSchoolKeys, useActiveSchoolId } from '@/features/schools';
import { studentKeys } from '@/features/students';
import { teacherKeys } from '@/features/teachers';
import type { Paginated } from '@/lib/api';
import { hasErrorCode } from '@/lib/axios';
import { STALE_TIME } from '@/lib/query';

import { groupsApi } from '../api/groups.api';
import { groupKeys } from '../constants/query-keys';
import type {
  CreateGroupRequest,
  Group,
  GroupListParams,
  GroupListScope,
  GroupWithSessionState,
  SessionState,
  UpdateGroupRequest,
} from '../types/group.types';

/** The active school id, or a placeholder that keeps queries disabled. */
export function useGroupScope() {
  const schoolId = useActiveSchoolId();
  return { schoolId: schoolId ?? 'none', enabled: schoolId !== null };
}

/**
 * `sessionState` is read by the API at request time, so a list showing it is
 * refreshed every minute while the page is open (not in the background).
 */
const LIVE_REFRESH_MS = 60_000;

/** One page of the school's groups; the previous page stays only within the same school. */
export function useGroupList(params: GroupListParams, options: { enabled?: boolean } = {}) {
  const { schoolId, enabled } = useGroupScope();
  return useQuery({
    queryKey: groupKeys.list(schoolId, params),
    queryFn: () => groupsApi.list(schoolId, params),
    enabled: enabled && (options.enabled ?? true),
    staleTime: STALE_TIME.short,
    refetchInterval: LIVE_REFRESH_MS,
    placeholderData: (previous, previousQuery) =>
      previousQuery?.queryKey[1] === schoolId ? previous : undefined,
  });
}

/**
 * One page of the school's groups whose `sessionState` is `session`. The API
 * has no such filter: every group of the status filter is loaded (in the
 * API's sort), filtered here, and paged here with the same page size, so the
 * page, the total and the pages are those of the filtered list.
 */
export function useGroupListBySession(params: GroupListParams, session: SessionState | null) {
  const { schoolId, enabled } = useGroupScope();
  const scope: GroupListScope = { sort: params.sort, statuses: params.statuses };
  const select = useCallback(
    (groups: GroupWithSessionState[]): Paginated<GroupWithSessionState> => {
      const matching = groups.filter((group) => group.sessionState === session);
      const start = (params.page - 1) * params.pageSize;
      return {
        items: matching.slice(start, start + params.pageSize),
        meta: {
          page: params.page,
          pageSize: params.pageSize,
          total: matching.length,
          totalPages: Math.ceil(matching.length / params.pageSize),
        },
      };
    },
    [session, params.page, params.pageSize],
  );
  return useQuery({
    queryKey: groupKeys.every(schoolId, scope),
    queryFn: () => groupsApi.every(schoolId, scope),
    enabled: enabled && session !== null,
    staleTime: STALE_TIME.short,
    refetchInterval: LIVE_REFRESH_MS,
    select,
    placeholderData: (previous, previousQuery) =>
      previousQuery?.queryKey[1] === schoolId ? previous : undefined,
  });
}

/**
 * Every group of the active school, ACTIVE and ARCHIVED, by name (to name
 * groups referenced by id elsewhere, e.g. an exam's targets).
 */
export function useSchoolGroups(options: { enabled?: boolean } = {}) {
  const { schoolId, enabled } = useGroupScope();
  const scope: GroupListScope = { sort: 'name', statuses: [] };
  return useQuery({
    queryKey: groupKeys.every(schoolId, scope),
    queryFn: () => groupsApi.every(schoolId, scope),
    enabled: enabled && (options.enabled ?? true),
    staleTime: STALE_TIME.short,
  });
}

/** Every ACTIVE group of the active school. */
export function useActiveGroups(options: { enabled?: boolean } = {}) {
  const { schoolId, enabled } = useGroupScope();
  return useQuery({
    queryKey: groupKeys.activeEveryone(schoolId),
    queryFn: () => groupsApi.allActive(schoolId),
    enabled: enabled && (options.enabled ?? true),
    staleTime: STALE_TIME.short,
  });
}

export function useGroup(groupId: string) {
  const { schoolId, enabled } = useGroupScope();
  return useQuery({
    queryKey: groupKeys.detail(schoolId, groupId),
    queryFn: () => groupsApi.get(groupId),
    enabled: enabled && groupId !== '',
    staleTime: STALE_TIME.short,
  });
}

export function useGroupHistory(groupId: string) {
  const { schoolId, enabled } = useGroupScope();
  return useQuery({
    queryKey: groupKeys.history(schoolId, groupId),
    queryFn: () => groupsApi.history(groupId),
    enabled: enabled && groupId !== '',
    staleTime: STALE_TIME.short,
  });
}

/**
 * After a group changes: keep the API's answer as the group's details (the
 * change operations do not return `sessionState`, so the known one is kept),
 * and refetch the school's group lists and the group's history, and what
 * shows a group elsewhere: the students' current group (`groupName`, also in a
 * Parent's children) and the Teachers' group lists.
 */
export function useGroupChanged() {
  const queryClient = useQueryClient();
  const { schoolId } = useGroupScope();
  return (group: Group) => {
    queryClient.setQueryData<Group>(groupKeys.detail(schoolId, group.id), (previous) => ({
      ...group,
      sessionState: group.sessionState ?? previous?.sessionState,
    }));
    void queryClient.invalidateQueries({ queryKey: groupKeys.lists(schoolId) });
    void queryClient.invalidateQueries({ queryKey: groupKeys.activeEveryone(schoolId) });
    void queryClient.invalidateQueries({ queryKey: groupKeys.history(schoolId, group.id) });
    void queryClient.invalidateQueries({ queryKey: teacherKeys.allGroups(schoolId) });
    void queryClient.invalidateQueries({ queryKey: studentKeys.all(schoolId) });
    void queryClient.invalidateQueries({ queryKey: parentKeys.all(schoolId) });
  };
}

/** A change refused because the group changed meanwhile: reload it, so the page shows its real state. */
export function useReloadGroupIfStale(groupId: string) {
  const queryClient = useQueryClient();
  const { schoolId } = useGroupScope();
  return (error: unknown) => {
    if (hasErrorCode(error, 'GROUP_ARCHIVED', 'GROUP_CONCURRENT_MODIFICATION', 'GROUP_NOT_FOUND')) {
      void queryClient.invalidateQueries({ queryKey: groupKeys.detail(schoolId, groupId) });
    }
  };
}

/** `POST /groups` in the active school. */
export function useCreateGroup() {
  const queryClient = useQueryClient();
  const { schoolId } = useGroupScope();
  const onChanged = useGroupChanged();
  return useMutation({
    mutationFn: (body: CreateGroupRequest) => groupsApi.create(body),
    onSuccess: (group) => {
      onChanged(group);
      void queryClient.invalidateQueries({ queryKey: activeSchoolKeys.dashboard(schoolId) });
      // A Teacher's `groupsCount` in this school changes with the group.
      if (group.teacher)
        void queryClient.invalidateQueries({ queryKey: teacherKeys.all(schoolId) });
    },
  });
}

/** `PATCH /groups/{id}` */
export function useUpdateGroup(groupId: string) {
  const onChanged = useGroupChanged();
  const onError = useReloadGroupIfStale(groupId);
  return useMutation({
    mutationFn: (body: UpdateGroupRequest) => groupsApi.update(groupId, body),
    onSuccess: onChanged,
    onError,
  });
}

/** `POST /groups/{id}/archive`: everything about the group changes (students out, slots retired). */
export function useArchiveGroup(groupId: string) {
  const queryClient = useQueryClient();
  const { schoolId } = useGroupScope();
  const onChanged = useGroupChanged();
  const onError = useReloadGroupIfStale(groupId);
  return useMutation({
    mutationFn: (reason: string | null) => groupsApi.archive(groupId, reason),
    onSuccess: (group) => {
      onChanged(group);
      void queryClient.invalidateQueries({ queryKey: groupKeys.members(schoolId, groupId) });
      void queryClient.invalidateQueries({ queryKey: groupKeys.slots(schoolId, groupId) });
      void queryClient.invalidateQueries({ queryKey: groupKeys.sessions(schoolId, groupId) });
      void queryClient.invalidateQueries({ queryKey: ['groups', schoolId, 'assignments'] });
      void queryClient.invalidateQueries({ queryKey: teacherKeys.all(schoolId) });
      void queryClient.invalidateQueries({ queryKey: activeSchoolKeys.dashboard(schoolId) });
    },
    onError,
  });
}

/** `PUT /groups/{id}/teacher` (assign or change) and `DELETE /groups/{id}/teacher` (remove). */
export function useGroupTeacher(groupId: string) {
  const queryClient = useQueryClient();
  const { schoolId } = useGroupScope();
  const onChanged = useGroupChanged();
  const onError = useReloadGroupIfStale(groupId);
  const afterChange = (group: Group) => {
    onChanged(group);
    void queryClient.invalidateQueries({ queryKey: teacherKeys.all(schoolId) });
  };
  const assign = useMutation({
    mutationFn: (teacherId: string) => groupsApi.assignTeacher(groupId, teacherId),
    onSuccess: afterChange,
    onError,
  });
  const remove = useMutation({
    mutationFn: () => groupsApi.removeTeacher(groupId),
    onSuccess: afterChange,
    onError: (error) => {
      onError(error);
      if (hasErrorCode(error, 'GROUP_HAS_NO_TEACHER')) {
        void queryClient.invalidateQueries({ queryKey: groupKeys.detail(schoolId, groupId) });
      }
    },
  });
  return { assign, remove };
}
