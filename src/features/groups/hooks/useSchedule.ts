import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { hasErrorCode } from '@/lib/axios';
import { STALE_TIME } from '@/lib/query';

import { scheduleApi } from '../api/schedule.api';
import { sessionsApi } from '../api/sessions.api';
import { groupKeys } from '../constants/query-keys';
import type { SessionListParams, SlotRequest } from '../types/group.types';
import { useGroupScope } from './useGroups';

export function useGroupSlots(groupId: string) {
  const { schoolId, enabled } = useGroupScope();
  return useQuery({
    queryKey: groupKeys.slots(schoolId, groupId),
    queryFn: () => scheduleApi.slots(groupId),
    enabled: enabled && groupId !== '',
    staleTime: STALE_TIME.short,
  });
}

export function useSlotHistory(groupId: string, options: { enabled: boolean }) {
  const { schoolId, enabled } = useGroupScope();
  return useQuery({
    queryKey: groupKeys.slotHistory(schoolId, groupId),
    queryFn: () => scheduleApi.history(groupId),
    enabled: enabled && groupId !== '' && options.enabled,
    staleTime: STALE_TIME.short,
  });
}

/** One page of the group's class sessions (read only for the School Manager). */
/** `GET /sessions/{id}` (kept under its group, refreshed with the group's sessions). */
export function useClassSession(groupId: string, sessionId: string) {
  const { schoolId, enabled } = useGroupScope();
  return useQuery({
    queryKey: groupKeys.session(schoolId, groupId, sessionId),
    queryFn: () => sessionsApi.get(sessionId),
    enabled: enabled && groupId !== '' && sessionId !== '',
    staleTime: STALE_TIME.short,
  });
}

export function useGroupSessions(groupId: string, params: SessionListParams) {
  const { schoolId, enabled } = useGroupScope();
  return useQuery({
    queryKey: groupKeys.sessionPage(schoolId, groupId, params),
    queryFn: () => sessionsApi.list(groupId, params),
    enabled: enabled && groupId !== '',
    staleTime: STALE_TIME.short,
    placeholderData: (previous, previousQuery) =>
      previousQuery?.queryKey[1] === schoolId ? previous : undefined,
  });
}

/**
 * The schedule changed: its slots and their history, and the sessions (the
 * system cancels sessions of a retired slot) and the group's session state.
 */
function useScheduleChanged(groupId: string) {
  const queryClient = useQueryClient();
  const { schoolId } = useGroupScope();
  return () => {
    void queryClient.invalidateQueries({ queryKey: groupKeys.slots(schoolId, groupId) });
    void queryClient.invalidateQueries({ queryKey: groupKeys.sessions(schoolId, groupId) });
    void queryClient.invalidateQueries({
      queryKey: groupKeys.detail(schoolId, groupId),
      exact: true,
    });
  };
}

/** Refused because the schedule changed meanwhile (or the group was archived): show the real slots. */
function useReloadSlots(groupId: string) {
  const queryClient = useQueryClient();
  const { schoolId } = useGroupScope();
  return (error: unknown) => {
    if (
      hasErrorCode(
        error,
        'SCHEDULE_SLOT_NOT_FOUND',
        'SCHEDULE_CONCURRENT_MODIFICATION',
        'GROUP_ARCHIVED',
      )
    ) {
      void queryClient.invalidateQueries({ queryKey: groupKeys.slots(schoolId, groupId) });
      void queryClient.invalidateQueries({
        queryKey: groupKeys.detail(schoolId, groupId),
        exact: true,
      });
    }
  };
}

/** `POST` (add) and `PATCH` (change: retire and replace) of a weekly slot. */
export function useSaveSlot(groupId: string) {
  const onChanged = useScheduleChanged(groupId);
  const onError = useReloadSlots(groupId);
  return useMutation({
    mutationFn: ({ slotId, body }: { slotId: string | null; body: Partial<SlotRequest> }) =>
      slotId === null
        ? scheduleApi.add(groupId, body as SlotRequest)
        : scheduleApi.change(groupId, slotId, body),
    onSuccess: onChanged,
    onError,
  });
}

/** `DELETE /group-schedules/{id}/slots/{slotId}` */
export function useRemoveSlot(groupId: string) {
  const onChanged = useScheduleChanged(groupId);
  const onError = useReloadSlots(groupId);
  return useMutation({
    mutationFn: (slotId: string) => scheduleApi.remove(groupId, slotId),
    onSuccess: onChanged,
    onError,
  });
}
