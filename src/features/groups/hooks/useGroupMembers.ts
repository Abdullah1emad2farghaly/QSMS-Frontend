import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { parentKeys } from '@/features/parents';
import { activeSchoolKeys } from '@/features/schools';
import { studentKeys } from '@/features/students';
import { teacherKeys } from '@/features/teachers';
import { hasErrorCode } from '@/lib/axios';
import { STALE_TIME } from '@/lib/query';

import { groupsApi } from '../api/groups.api';
import { groupKeys } from '../constants/query-keys';
import type { MemberListParams } from '../types/group.types';
import { useGroupScope } from './useGroups';

/** One page of the students in the group now. */
export function useGroupMembers(groupId: string, params: MemberListParams) {
  const { schoolId, enabled } = useGroupScope();
  return useQuery({
    queryKey: groupKeys.memberPage(schoolId, groupId, params),
    queryFn: () => groupsApi.members(groupId, params),
    enabled: enabled && groupId !== '',
    staleTime: STALE_TIME.short,
    placeholderData: (previous, previousQuery) =>
      previousQuery?.queryKey[1] === schoolId ? previous : undefined,
  });
}

/** Every student currently in the group (all pages). */
export function useAllGroupMembers(groupId: string, options: { enabled?: boolean } = {}) {
  const { schoolId, enabled } = useGroupScope();
  return useQuery({
    queryKey: groupKeys.allMembers(schoolId, groupId),
    queryFn: () => groupsApi.allMembers(groupId),
    enabled: enabled && groupId !== '' && (options.enabled ?? true),
    staleTime: STALE_TIME.short,
  });
}

/** A student's periods in groups (oldest first). */
export function useStudentAssignments(studentId: string | null) {
  const { schoolId, enabled } = useGroupScope();
  return useQuery({
    queryKey: groupKeys.assignments(schoolId, studentId ?? 'none'),
    queryFn: () => groupsApi.assignments(studentId ?? ''),
    enabled: enabled && studentId !== null,
    staleTime: STALE_TIME.short,
  });
}

/**
 * Membership changed: the members and the count of each group involved, the
 * school's group lists (counts), the student's periods and the dashboard, the
 * students' current group (lists, details, a Parent's children) and the
 * Teachers' groups (counts).
 */
function useMembershipChanged() {
  const queryClient = useQueryClient();
  const { schoolId } = useGroupScope();
  return (groupIds: string[], studentId: string) => {
    for (const groupId of groupIds) {
      void queryClient.invalidateQueries({ queryKey: groupKeys.members(schoolId, groupId) });
      void queryClient.invalidateQueries({
        queryKey: groupKeys.detail(schoolId, groupId),
        exact: true,
      });
    }
    void queryClient.invalidateQueries({ queryKey: groupKeys.lists(schoolId) });
    void queryClient.invalidateQueries({ queryKey: groupKeys.activeEveryone(schoolId) });
    void queryClient.invalidateQueries({ queryKey: groupKeys.assignments(schoolId, studentId) });
    void queryClient.invalidateQueries({ queryKey: activeSchoolKeys.dashboard(schoolId) });
    void queryClient.invalidateQueries({ queryKey: studentKeys.all(schoolId) });
    void queryClient.invalidateQueries({ queryKey: parentKeys.all(schoolId) });
    void queryClient.invalidateQueries({ queryKey: teacherKeys.allGroups(schoolId) });
  };
}

/** Refused because the membership changed meanwhile: show the real members. */
function useReloadMembers(groupId: string) {
  const queryClient = useQueryClient();
  const { schoolId } = useGroupScope();
  return (error: unknown) => {
    if (
      hasErrorCode(
        error,
        'GROUP_STUDENT_NOT_ASSIGNED',
        'GROUP_CONCURRENT_MODIFICATION',
        'GROUP_ARCHIVED',
        'GROUP_STUDENT_NOT_ACTIVE',
      )
    ) {
      void queryClient.invalidateQueries({ queryKey: groupKeys.members(schoolId, groupId) });
      void queryClient.invalidateQueries({
        queryKey: groupKeys.detail(schoolId, groupId),
        exact: true,
      });
    }
  };
}

/** `POST /groups/{id}/students` */
export function useAddMember(groupId: string) {
  const onChanged = useMembershipChanged();
  const onError = useReloadMembers(groupId);
  return useMutation({
    mutationFn: (studentId: string) => groupsApi.addMember(groupId, studentId),
    onSuccess: (member) => onChanged([groupId], member.studentId),
    onError,
  });
}

/** `DELETE /groups/{id}/students/{studentId}` */
export function useRemoveMember(groupId: string) {
  const onChanged = useMembershipChanged();
  const onError = useReloadMembers(groupId);
  return useMutation({
    mutationFn: (studentId: string) => groupsApi.removeMember(groupId, studentId),
    onSuccess: (_result, studentId) => onChanged([groupId], studentId),
    onError,
  });
}

/** `POST /groups/{id}/students/{studentId}/move`: one transaction on the API; nothing is combined here. */
export function useMoveMember(groupId: string) {
  const onChanged = useMembershipChanged();
  const onError = useReloadMembers(groupId);
  return useMutation({
    mutationFn: ({
      studentId,
      targetGroupId,
      reason,
    }: {
      studentId: string;
      targetGroupId: string;
      reason: string;
    }) => groupsApi.moveMember(groupId, studentId, targetGroupId, reason),
    onSuccess: (_member, { studentId, targetGroupId }) =>
      onChanged([groupId, targetGroupId], studentId),
    onError,
  });
}
