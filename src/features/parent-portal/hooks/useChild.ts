import { useQuery } from '@tanstack/react-query';

import { STALE_TIME } from '@/lib/query';

import { parentPortalApi } from '../api/parent-portal.api';
import { parentPortalKeys } from '../constants/query-keys';
import { useParentScope } from './useParentScope';

/** `GET /students/{id}`: one of the caller's children. */
export function useChild(studentId: string) {
  const { userId, enabled } = useParentScope();
  return useQuery({
    queryKey: parentPortalKeys.child(userId, studentId),
    queryFn: () => parentPortalApi.child(studentId),
    enabled: enabled && studentId !== '',
    staleTime: STALE_TIME.default,
  });
}

/** `GET /groups/{id}` of the child's current group; nothing is read without one. */
export function useChildGroup(groupId: string | null) {
  const { userId, enabled } = useParentScope();
  return useQuery({
    queryKey: parentPortalKeys.group(userId, groupId ?? 'none'),
    queryFn: () => parentPortalApi.group(groupId ?? ''),
    enabled: enabled && groupId !== null,
    staleTime: STALE_TIME.default,
  });
}

/** `GET /group-schedules/{id}/slots` of the child's current group; nothing is read without one. */
export function useChildGroupSlots(groupId: string | null) {
  const { userId, enabled } = useParentScope();
  return useQuery({
    queryKey: parentPortalKeys.groupSlots(userId, groupId ?? 'none'),
    queryFn: () => parentPortalApi.groupSlots(groupId ?? ''),
    enabled: enabled && groupId !== null,
    staleTime: STALE_TIME.default,
  });
}
