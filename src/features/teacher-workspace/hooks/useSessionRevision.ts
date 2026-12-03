import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { hasErrorCode } from '@/lib/axios';
import { STALE_TIME } from '@/lib/query';

import { teacherWorkspaceApi } from '../api/teacher-workspace.api';
import { LIVE_REFRESH_MS, teacherWorkspaceKeys } from '../constants/query-keys';
import type {
  CorrectRevisionRequest,
  DefineRevisionAssignmentRequest,
  RecordRevisionRequest,
  RevisionRangeRequest,
} from '../types/teacher-workspace.types';
import { useTeacherScope } from './useTeacherScope';

/** Refusals meaning the session moved (window closed, cancelled, reassigned): the session is read again. */
const SESSION_CHANGED = [
  'SMART_GUARD_OUTSIDE_SESSION_WINDOW',
  'SMART_GUARD_SESSION_CANCELLED',
  'SMART_GUARD_NOT_SESSION_TEACHER',
  'REVISION_NOT_SESSION_TEACHER',
  'REVISION_SESSION_CANCELLED',
  'REVISION_ASSIGNMENT_WINDOW_CLOSED',
  'REVISION_CORRECTION_WINDOW_CLOSED',
] as const;
/** Refusals meaning the revision changed meanwhile: it is read again. */
const STUDY_CHANGED = [
  'REVISION_ASSIGNMENT_ALREADY_DEFINED',
  'REVISION_ASSIGNMENT_CANCELLED',
  'REVISION_ASSIGNMENT_NOT_FOUND',
  'REVISION_RECORD_NOT_FOUND',
  'REVISION_STUDENT_NOT_IN_GROUP',
  ...SESSION_CHANGED,
] as const;

/**
 * `GET /revision/sessions/{id}`: only for the Teacher assigned to the session
 * (`enabled` says so); refreshed every minute while it can still change.
 */
export function useSessionRevision(
  groupId: string,
  sessionId: string,
  options: { enabled: boolean; live: boolean },
) {
  const { schoolId, enabled } = useTeacherScope();
  return useQuery({
    queryKey: teacherWorkspaceKeys.revision(schoolId, groupId, sessionId),
    queryFn: () => teacherWorkspaceApi.revision(sessionId),
    enabled: enabled && groupId !== '' && sessionId !== '' && options.enabled,
    staleTime: STALE_TIME.short,
    refetchInterval: options.live ? LIVE_REFRESH_MS : false,
  });
}

/** After a write or a refusal: read again what the API says now. No optimistic update. */
function useRefreshRevision(groupId: string, sessionId: string) {
  const queryClient = useQueryClient();
  const { schoolId } = useTeacherScope();
  const revision = () =>
    void queryClient.invalidateQueries({
      queryKey: teacherWorkspaceKeys.revision(schoolId, groupId, sessionId),
    });
  return {
    revision,
    afterRefusal: (error: unknown) => {
      if (hasErrorCode(error, ...STUDY_CHANGED)) revision();
      if (hasErrorCode(error, 'REVISION_STUDENT_NOT_IN_GROUP')) {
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

function useRevisionMutation<TVariables, TData>(
  groupId: string,
  sessionId: string,
  mutationFn: (variables: TVariables) => Promise<TData>,
) {
  const refresh = useRefreshRevision(groupId, sessionId);
  return useMutation({
    mutationFn,
    onSuccess: () => refresh.revision(),
    onError: (error) => refresh.afterRefusal(error),
  });
}

/** `POST /revision/sessions/{id}/records`: one atomic batch with one GPS reading. */
export function useRecordRevision(groupId: string, sessionId: string) {
  return useRevisionMutation(groupId, sessionId, (body: RecordRevisionRequest) =>
    teacherWorkspaceApi.recordRevision(sessionId, body),
  );
}

/** `PUT /revision/records/{id}`: a corrected range, with one GPS reading. */
export function useCorrectRevision(groupId: string, sessionId: string) {
  return useRevisionMutation(
    groupId,
    sessionId,
    ({ recordId, body }: { recordId: string; body: CorrectRevisionRequest }) =>
      teacherWorkspaceApi.correctRevision(recordId, body),
  );
}

/** `POST /revision/sessions/{id}/assignments`: the next session's assignment. */
export function useDefineRevisionAssignment(groupId: string, sessionId: string) {
  return useRevisionMutation(groupId, sessionId, (body: DefineRevisionAssignmentRequest) =>
    teacherWorkspaceApi.defineRevisionAssignment(sessionId, body),
  );
}

/** `PUT /revision/assignments/{id}`. */
export function useChangeRevisionAssignment(groupId: string, sessionId: string) {
  return useRevisionMutation(
    groupId,
    sessionId,
    ({ assignmentId, range }: { assignmentId: string; range: RevisionRangeRequest }) =>
      teacherWorkspaceApi.changeRevisionAssignment(assignmentId, range),
  );
}

/** `POST /revision/assignments/{id}/cancel`. */
export function useCancelRevisionAssignment(groupId: string, sessionId: string) {
  return useRevisionMutation(groupId, sessionId, (assignmentId: string) =>
    teacherWorkspaceApi.cancelRevisionAssignment(assignmentId),
  );
}
