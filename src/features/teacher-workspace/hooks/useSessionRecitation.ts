import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import type { SessionRecitation, SessionStudy } from '@/features/academics';
import { hasErrorCode } from '@/lib/axios';
import { STALE_TIME } from '@/lib/query';

import { teacherWorkspaceApi } from '../api/teacher-workspace.api';
import { LIVE_REFRESH_MS, teacherWorkspaceKeys } from '../constants/query-keys';
import type { TeacherStudyKind } from '../types/study-kit.types';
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

/** `GET /recitation/sessions/{id}`, with an optional projection of the answer. */
function useRecitationQuery<TData>(
  groupId: string,
  sessionId: string,
  options: RecitationOptions,
  select?: (recitation: SessionRecitation) => TData,
) {
  const { schoolId, enabled } = useTeacherScope();
  return useQuery({
    queryKey: teacherWorkspaceKeys.recitation(schoolId, groupId, sessionId),
    queryFn: () => teacherWorkspaceApi.recitation(sessionId),
    enabled: enabled && groupId !== '' && sessionId !== '' && options.enabled,
    staleTime: STALE_TIME.short,
    refetchInterval: options.live ? LIVE_REFRESH_MS : false,
    select,
  });
}

/** The whole recitation of a session: memorization and revision together. */
export function useSessionRecitation(
  groupId: string,
  sessionId: string,
  options: RecitationOptions,
) {
  return useRecitationQuery<SessionRecitation>(groupId, sessionId, options);
}

const pickMemorization = (recitation: SessionRecitation): SessionStudy => recitation.memorization;
const pickRevision = (recitation: SessionRecitation): SessionStudy => recitation.revision;

/** One kind of the session's study, read from the shared recitation (no request of its own). */
export function useRecitationStudy(
  kind: TeacherStudyKind,
  groupId: string,
  sessionId: string,
  options: RecitationOptions,
) {
  return useRecitationQuery(
    groupId,
    sessionId,
    options,
    kind === 'memorization' ? pickMemorization : pickRevision,
  );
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
