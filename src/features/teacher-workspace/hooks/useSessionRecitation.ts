import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { hasErrorCode } from '@/lib/axios';
import { STALE_TIME } from '@/lib/query';

import { teacherWorkspaceApi } from '../api/teacher-workspace.api';
import { LIVE_REFRESH_MS, teacherWorkspaceKeys } from '../constants/query-keys';
import type {
  DefineRecitationAssignmentsRequest,
  RecordRecitationRequest,
} from '../types/teacher-workspace.types';
import { useTeacherScope } from './useTeacherScope';

/**
 * A session's memorization and revision come from ONE endpoint
 * (`GET /recitation/sessions/{id}`) and are cached under ONE key, so the
 * memorization, revision and evaluations sections of a session page share a
 * single request and always show the same moment. Writes go to
 * `/recitation/sessions/{id}/records|assignments` (both parts in one atomic
 * request) or to the per-item endpoints of each module (change, cancel,
 * correct), and every one of them reads the session's recitation again.
 */

/** Refusals meaning the session moved (window closed, cancelled, reassigned): the session is read again. */
export const RECITATION_SESSION_CHANGED = [
  'SMART_GUARD_OUTSIDE_SESSION_WINDOW',
  'SMART_GUARD_SESSION_CANCELLED',
  'SMART_GUARD_NOT_SESSION_TEACHER',
  'MEMORIZATION_NOT_SESSION_TEACHER',
  'MEMORIZATION_SESSION_CANCELLED',
  'MEMORIZATION_ASSIGNMENT_WINDOW_CLOSED',
  'MEMORIZATION_CORRECTION_WINDOW_CLOSED',
  'REVISION_NOT_SESSION_TEACHER',
  'REVISION_SESSION_CANCELLED',
  'REVISION_ASSIGNMENT_WINDOW_CLOSED',
  'REVISION_CORRECTION_WINDOW_CLOSED',
] as const;

/** Refusals meaning the session's memorization or revision changed meanwhile: it is read again. */
export const RECITATION_CHANGED = [
  'MEMORIZATION_ASSIGNMENT_ALREADY_DEFINED',
  'MEMORIZATION_ASSIGNMENT_CANCELLED',
  'MEMORIZATION_ASSIGNMENT_NOT_FOUND',
  'MEMORIZATION_RECORD_NOT_FOUND',
  'MEMORIZATION_STUDENT_NOT_IN_GROUP',
  'REVISION_ASSIGNMENT_ALREADY_DEFINED',
  'REVISION_ASSIGNMENT_CANCELLED',
  'REVISION_ASSIGNMENT_NOT_FOUND',
  'REVISION_RECORD_NOT_FOUND',
  'REVISION_STUDENT_NOT_IN_GROUP',
  ...RECITATION_SESSION_CHANGED,
] as const;

/** Refusals meaning a student left the group: the roster is read again. */
const ROSTER_CHANGED = [
  'MEMORIZATION_STUDENT_NOT_IN_GROUP',
  'REVISION_STUDENT_NOT_IN_GROUP',
] as const;

interface RecitationOptions {
  /** Only the Teacher assigned to the session reads it. */
  enabled: boolean;
  /** Refreshed every minute while the session can still change. */
  live: boolean;
}

/**
 * `GET /recitation/sessions/{id}`: the session's memorization and revision
 * together. Only for the Teacher assigned to the session (`enabled`);
 * refreshed every minute while it can still change (`live`).
 */
export function useSessionRecitation(
  groupId: string,
  sessionId: string,
  options: RecitationOptions,
) {
  const { schoolId, enabled } = useTeacherScope();
  return useQuery({
    queryKey: teacherWorkspaceKeys.recitation(schoolId, groupId, sessionId),
    queryFn: () => teacherWorkspaceApi.recitation(sessionId),
    enabled: enabled && groupId !== '' && sessionId !== '' && options.enabled,
    staleTime: STALE_TIME.short,
    refetchInterval: options.live ? LIVE_REFRESH_MS : false,
  });
}

/** After a write or a refusal: read again what the API says now. No optimistic update. */
function useRefreshRecitation(groupId: string, sessionId: string) {
  const queryClient = useQueryClient();
  const { schoolId } = useTeacherScope();
  const invalidate = (queryKey: readonly unknown[]) =>
    void queryClient.invalidateQueries({ queryKey });
  const recitation = () =>
    invalidate(teacherWorkspaceKeys.recitation(schoolId, groupId, sessionId));
  return {
    recitation,
    afterRefusal: (error: unknown) => {
      if (hasErrorCode(error, ...RECITATION_CHANGED)) recitation();
      if (hasErrorCode(error, ...ROSTER_CHANGED)) {
        invalidate(teacherWorkspaceKeys.roster(schoolId, groupId));
      }
      if (hasErrorCode(error, ...RECITATION_SESSION_CHANGED)) {
        invalidate(teacherWorkspaceKeys.session(schoolId, groupId, sessionId));
      }
    },
  };
}

/** A write on the session's recitation: on success or on a refusal, the right data is read again. */
export function useRecitationMutation<TVariables, TData>(
  groupId: string,
  sessionId: string,
  mutationFn: (variables: TVariables) => Promise<TData>,
) {
  const refresh = useRefreshRecitation(groupId, sessionId);
  return useMutation({
    mutationFn,
    onSuccess: () => refresh.recitation(),
    onError: (error) => refresh.afterRefusal(error),
  });
}

/**
 * `POST /recitation/sessions/{id}/records`: the memorization and revision
 * staged on the sheet, with ONE GPS reading; saved together or not at all.
 */
export function useRecordRecitation(groupId: string, sessionId: string) {
  return useRecitationMutation(groupId, sessionId, (body: RecordRecitationRequest) =>
    teacherWorkspaceApi.recordRecitation(sessionId, body),
  );
}

/**
 * `POST /recitation/sessions/{id}/assignments`: the next session's
 * memorization and revision assignments staged during this one (no GPS);
 * saved together or not at all.
 */
export function useDefineRecitationAssignments(groupId: string, sessionId: string) {
  return useRecitationMutation(groupId, sessionId, (body: DefineRecitationAssignmentsRequest) =>
    teacherWorkspaceApi.defineRecitationAssignments(sessionId, body),
  );
}
