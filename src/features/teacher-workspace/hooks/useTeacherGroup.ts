import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import type { ClassSession } from '@/features/groups';
import { hasErrorCode } from '@/lib/axios';
import { STALE_TIME } from '@/lib/query';

import { teacherWorkspaceApi } from '../api/teacher-workspace.api';
import { LIVE_REFRESH_MS, teacherWorkspaceKeys } from '../constants/query-keys';
import type { GroupSessionParams, GroupStudentParams } from '../types/teacher-workspace.types';
import { useTeacherScope } from './useTeacherScope';

/** A session the system no longer moves: nothing to refresh. */
const isFinal = (session: ClassSession | undefined) =>
  session?.status === 'COMPLETED' || session?.status === 'CANCELLED';

/**
 * `GET /groups/{id}` for its Teacher. `sessionState` is read at request time,
 * so the group refreshes every minute while open. The caller checks that the
 * group belongs to the active school.
 */
export function useTeacherGroup(groupId: string) {
  const { schoolId, enabled } = useTeacherScope();
  return useQuery({
    queryKey: teacherWorkspaceKeys.groupDetail(schoolId, groupId),
    queryFn: () => teacherWorkspaceApi.group(groupId),
    enabled: enabled && groupId !== '',
    staleTime: STALE_TIME.short,
    refetchInterval: LIVE_REFRESH_MS,
  });
}

/** One page of the students in the group now; the previous page stays while the next loads. */
export function useGroupStudents(
  groupId: string,
  params: GroupStudentParams,
  options: { enabled?: boolean } = {},
) {
  const { schoolId, enabled } = useTeacherScope();
  return useQuery({
    queryKey: teacherWorkspaceKeys.groupStudents(schoolId, groupId, params),
    queryFn: () => teacherWorkspaceApi.groupStudents(groupId, params),
    enabled: enabled && groupId !== '' && (options.enabled ?? true),
    staleTime: STALE_TIME.short,
    placeholderData: (previous, previousQuery) =>
      previousQuery?.queryKey[1] === schoolId && previousQuery.queryKey[3] === groupId
        ? previous
        : undefined,
  });
}

/** The group's ACTIVE weekly slots. */
export function useGroupSlots(groupId: string, options: { enabled?: boolean } = {}) {
  const { schoolId, enabled } = useTeacherScope();
  return useQuery({
    queryKey: teacherWorkspaceKeys.groupSlots(schoolId, groupId),
    queryFn: () => teacherWorkspaceApi.groupSlots(groupId),
    enabled: enabled && groupId !== '' && (options.enabled ?? true),
    staleTime: STALE_TIME.short,
  });
}

/** One page of the group's sessions; statuses move on their own, so it refreshes every minute. */
export function useGroupSessions(
  groupId: string,
  params: GroupSessionParams,
  options: { enabled?: boolean } = {},
) {
  const { schoolId, enabled } = useTeacherScope();
  return useQuery({
    queryKey: teacherWorkspaceKeys.groupSessions(schoolId, groupId, params),
    queryFn: () => teacherWorkspaceApi.groupSessions(groupId, params),
    enabled: enabled && groupId !== '' && (options.enabled ?? true),
    staleTime: STALE_TIME.short,
    refetchInterval: LIVE_REFRESH_MS,
    placeholderData: (previous, previousQuery) =>
      previousQuery?.queryKey[1] === schoolId && previousQuery.queryKey[3] === groupId
        ? previous
        : undefined,
  });
}

/** `GET /sessions/{id}`; refreshed every minute until the session is completed or cancelled. */
export function useTeacherSession(groupId: string, sessionId: string) {
  const { schoolId, enabled } = useTeacherScope();
  return useQuery({
    queryKey: teacherWorkspaceKeys.session(schoolId, groupId, sessionId),
    queryFn: () => teacherWorkspaceApi.session(sessionId),
    enabled: enabled && groupId !== '' && sessionId !== '',
    staleTime: STALE_TIME.short,
    refetchInterval: (query) => (isFinal(query.state.data) ? false : LIVE_REFRESH_MS),
  });
}

/** `GET /students/{id}`: the Teacher's (minimal) view of a student of the group. */
export function useGroupStudent(groupId: string, studentId: string) {
  const { schoolId, enabled } = useTeacherScope();
  return useQuery({
    queryKey: teacherWorkspaceKeys.student(schoolId, groupId, studentId),
    queryFn: () => teacherWorkspaceApi.student(studentId),
    enabled: enabled && groupId !== '' && studentId !== '',
    staleTime: STALE_TIME.default,
  });
}

/**
 * `POST /sessions/{id}/cancel`. No optimistic update: the API's session
 * replaces the cached one, then the group's sessions, the group
 * (`sessionState`) and the Teacher's own lists are read again. A refusal
 * because the session moved meanwhile (`CLASS_SESSION_NOT_CANCELLABLE`)
 * reloads it, so the page shows its real state.
 */
export function useCancelSession(groupId: string, sessionId: string) {
  const queryClient = useQueryClient();
  const { schoolId } = useTeacherScope();

  const refreshAround = () => {
    void queryClient.invalidateQueries({
      queryKey: teacherWorkspaceKeys.groupSessionLists(schoolId, groupId),
    });
    void queryClient.invalidateQueries({
      queryKey: teacherWorkspaceKeys.groupDetail(schoolId, groupId),
    });
    void queryClient.invalidateQueries({ queryKey: teacherWorkspaceKeys.sessions(schoolId) });
    void queryClient.invalidateQueries({ queryKey: teacherWorkspaceKeys.groups(schoolId) });
  };

  return useMutation({
    mutationFn: (reason: string) => teacherWorkspaceApi.cancelSession(sessionId, reason),
    onSuccess: (session) => {
      queryClient.setQueryData(teacherWorkspaceKeys.session(schoolId, groupId, sessionId), session);
      refreshAround();
    },
    onError: (error) => {
      if (hasErrorCode(error, 'CLASS_SESSION_NOT_CANCELLABLE', 'CLASS_SESSION_NOT_FOUND')) {
        void queryClient.invalidateQueries({
          queryKey: teacherWorkspaceKeys.session(schoolId, groupId, sessionId),
        });
        refreshAround();
      }
    },
  });
}
