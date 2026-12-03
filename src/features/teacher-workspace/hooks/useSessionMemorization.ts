import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { hasErrorCode } from '@/lib/axios';
import { STALE_TIME } from '@/lib/query';

import { teacherWorkspaceApi } from '../api/teacher-workspace.api';
import { LIVE_REFRESH_MS, teacherWorkspaceKeys } from '../constants/query-keys';
import type {
  CorrectMemorizationRequest,
  DefineAssignmentRequest,
  RangeRequest,
  RecordMemorizationRequest,
} from '../types/teacher-workspace.types';
import { useTeacherScope } from './useTeacherScope';

/** Refusals meaning the session moved (window closed, cancelled, reassigned): the session is read again. */
const SESSION_CHANGED = [
  'SMART_GUARD_OUTSIDE_SESSION_WINDOW',
  'SMART_GUARD_SESSION_CANCELLED',
  'SMART_GUARD_NOT_SESSION_TEACHER',
  'MEMORIZATION_NOT_SESSION_TEACHER',
  'MEMORIZATION_SESSION_CANCELLED',
  'MEMORIZATION_ASSIGNMENT_WINDOW_CLOSED',
  'MEMORIZATION_CORRECTION_WINDOW_CLOSED',
] as const;
/** Refusals meaning the memorization changed meanwhile: it is read again. */
const STUDY_CHANGED = [
  'MEMORIZATION_ASSIGNMENT_ALREADY_DEFINED',
  'MEMORIZATION_ASSIGNMENT_CANCELLED',
  'MEMORIZATION_ASSIGNMENT_NOT_FOUND',
  'MEMORIZATION_RECORD_NOT_FOUND',
  'MEMORIZATION_STUDENT_NOT_IN_GROUP',
  ...SESSION_CHANGED,
] as const;

/**
 * `GET /memorization/sessions/{id}`: only for the Teacher assigned to the
 * session (`enabled` says so); refreshed every minute while it can still change.
 */
export function useSessionMemorization(
  groupId: string,
  sessionId: string,
  options: { enabled: boolean; live: boolean },
) {
  const { schoolId, enabled } = useTeacherScope();
  return useQuery({
    queryKey: teacherWorkspaceKeys.memorization(schoolId, groupId, sessionId),
    queryFn: () => teacherWorkspaceApi.memorization(sessionId),
    enabled: enabled && groupId !== '' && sessionId !== '' && options.enabled,
    staleTime: STALE_TIME.short,
    refetchInterval: options.live ? LIVE_REFRESH_MS : false,
  });
}

/** After a write or a refusal: read again what the API says now. No optimistic update. */
function useRefreshMemorization(groupId: string, sessionId: string) {
  const queryClient = useQueryClient();
  const { schoolId } = useTeacherScope();
  const memorization = () =>
    void queryClient.invalidateQueries({
      queryKey: teacherWorkspaceKeys.memorization(schoolId, groupId, sessionId),
    });
  return {
    memorization,
    afterRefusal: (error: unknown) => {
      if (hasErrorCode(error, ...STUDY_CHANGED)) memorization();
      if (hasErrorCode(error, 'MEMORIZATION_STUDENT_NOT_IN_GROUP')) {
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

function useMemorizationMutation<TVariables, TData>(
  groupId: string,
  sessionId: string,
  mutationFn: (variables: TVariables) => Promise<TData>,
) {
  const refresh = useRefreshMemorization(groupId, sessionId);
  return useMutation({
    mutationFn,
    onSuccess: () => refresh.memorization(),
    onError: (error) => refresh.afterRefusal(error),
  });
}

/** `POST /memorization/sessions/{id}/records`: one atomic batch with one GPS reading. */
export function useRecordMemorization(groupId: string, sessionId: string) {
  return useMemorizationMutation(groupId, sessionId, (body: RecordMemorizationRequest) =>
    teacherWorkspaceApi.recordMemorization(sessionId, body),
  );
}

/** `PUT /memorization/records/{id}`: a corrected range, with one GPS reading. */
export function useCorrectMemorization(groupId: string, sessionId: string) {
  return useMemorizationMutation(
    groupId,
    sessionId,
    ({ recordId, body }: { recordId: string; body: CorrectMemorizationRequest }) =>
      teacherWorkspaceApi.correctMemorization(recordId, body),
  );
}

/** `POST /memorization/sessions/{id}/assignments`: the next session's assignment. */
export function useDefineAssignment(groupId: string, sessionId: string) {
  return useMemorizationMutation(groupId, sessionId, (body: DefineAssignmentRequest) =>
    teacherWorkspaceApi.defineMemorizationAssignment(sessionId, body),
  );
}

/** `PUT /memorization/assignments/{id}`. */
export function useChangeAssignment(groupId: string, sessionId: string) {
  return useMemorizationMutation(
    groupId,
    sessionId,
    ({ assignmentId, range }: { assignmentId: string; range: RangeRequest }) =>
      teacherWorkspaceApi.changeMemorizationAssignment(assignmentId, range),
  );
}

/** `POST /memorization/assignments/{id}/cancel`. */
export function useCancelAssignment(groupId: string, sessionId: string) {
  return useMemorizationMutation(groupId, sessionId, (assignmentId: string) =>
    teacherWorkspaceApi.cancelMemorizationAssignment(assignmentId),
  );
}
