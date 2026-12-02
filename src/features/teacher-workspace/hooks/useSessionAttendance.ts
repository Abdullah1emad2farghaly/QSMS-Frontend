import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { hasErrorCode } from '@/lib/axios';
import { STALE_TIME } from '@/lib/query';

import { teacherWorkspaceApi } from '../api/teacher-workspace.api';
import { LIVE_REFRESH_MS, teacherWorkspaceKeys } from '../constants/query-keys';
import type { CheckInRequest, RecordStudentsRequest } from '../types/teacher-workspace.types';
import { useTeacherScope } from './useTeacherScope';

/** Refusals that mean the session moved (window closed, cancelled, reassigned): the session is read again. */
const SESSION_CHANGED = [
  'SMART_GUARD_OUTSIDE_SESSION_WINDOW',
  'SMART_GUARD_SESSION_CANCELLED',
  'ATTENDANCE_SESSION_CANCELLED',
  'SMART_GUARD_NOT_SESSION_TEACHER',
] as const;
/** Refusals that mean the records changed meanwhile: the attendance is read again. */
const RECORDS_CHANGED = [
  'ATTENDANCE_CONCURRENT_CHANGE',
  'ATTENDANCE_CORRECTION_REASON_REQUIRED',
  'ATTENDANCE_STUDENT_NOT_IN_GROUP',
  ...SESSION_CHANGED,
] as const;

/**
 * `GET /attendance/sessions/{id}`: only for the Teacher assigned to the session
 * (`enabled` says so). Refreshed every minute while attendance can still change.
 */
export function useSessionAttendance(
  groupId: string,
  sessionId: string,
  options: { enabled: boolean; live: boolean },
) {
  const { schoolId, enabled } = useTeacherScope();
  return useQuery({
    queryKey: teacherWorkspaceKeys.attendance(schoolId, groupId, sessionId),
    queryFn: () => teacherWorkspaceApi.attendance(sessionId),
    enabled: enabled && groupId !== '' && sessionId !== '' && options.enabled,
    staleTime: STALE_TIME.short,
    refetchInterval: options.live ? LIVE_REFRESH_MS : false,
  });
}

/** Every student in the group now: who can be marked. */
export function useGroupRoster(groupId: string, options: { enabled: boolean }) {
  const { schoolId, enabled } = useTeacherScope();
  return useQuery({
    queryKey: teacherWorkspaceKeys.roster(schoolId, groupId),
    queryFn: () => teacherWorkspaceApi.groupRoster(groupId),
    enabled: enabled && groupId !== '' && options.enabled,
    staleTime: STALE_TIME.short,
  });
}

/** After a write or a refusal: read again what the API says now. */
function useRefreshAttendance(groupId: string, sessionId: string) {
  const queryClient = useQueryClient();
  const { schoolId } = useTeacherScope();
  const attendance = () =>
    void queryClient.invalidateQueries({
      queryKey: teacherWorkspaceKeys.attendance(schoolId, groupId, sessionId),
    });
  return {
    attendance,
    afterRefusal: (error: unknown) => {
      if (hasErrorCode(error, ...RECORDS_CHANGED)) attendance();
      if (hasErrorCode(error, 'ATTENDANCE_STUDENT_NOT_IN_GROUP')) {
        void queryClient.invalidateQueries({
          queryKey: teacherWorkspaceKeys.roster(schoolId, groupId),
        });
      }
      if (hasErrorCode(error, ...SESSION_CHANGED)) {
        void queryClient.invalidateQueries({
          queryKey: teacherWorkspaceKeys.session(schoolId, groupId, sessionId),
        });
      }
    },
  };
}

/**
 * `POST /attendance/sessions/{id}/students`: one atomic batch with one GPS
 * reading. No optimistic update: the attendance is read again afterwards.
 */
export function useRecordStudents(groupId: string, sessionId: string) {
  const refresh = useRefreshAttendance(groupId, sessionId);
  return useMutation({
    mutationFn: (body: RecordStudentsRequest) =>
      teacherWorkspaceApi.recordStudents(sessionId, body),
    onSuccess: () => refresh.attendance(),
    onError: (error) => refresh.afterRefusal(error),
  });
}

/** `POST /attendance/sessions/{id}/teacher/check-in`: the Teacher's own PRESENT, with one GPS reading. */
export function useCheckIn(groupId: string, sessionId: string) {
  const refresh = useRefreshAttendance(groupId, sessionId);
  return useMutation({
    mutationFn: (body: CheckInRequest) => teacherWorkspaceApi.checkIn(sessionId, body),
    onSuccess: () => refresh.attendance(),
    onError: (error) => refresh.afterRefusal(error),
  });
}
