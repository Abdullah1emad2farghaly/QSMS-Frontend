import type { RevisionRange } from '@/features/academics';
import type { Gps } from '@/features/public-creation';

import { teacherWorkspaceApi } from '../api/teacher-workspace.api';
import type {
  CorrectRevisionRequest,
  DefineRevisionAssignmentRequest,
  RevisionRangeRequest,
  RevisionRecordWrite,
  StudyBatchResult,
} from '../types/teacher-workspace.types';
import { useRecitationMutation, useRecitationStudy } from './useSessionRecitation';

/**
 * The session's revision, from the shared `GET /recitation/sessions/{id}`:
 * only for the Teacher assigned to the session (`enabled` says so); refreshed
 * every minute while it can still change.
 */
export function useSessionRevision(
  groupId: string,
  sessionId: string,
  options: { enabled: boolean; live: boolean },
) {
  return useRecitationStudy('revision', groupId, sessionId, options);
}

/**
 * `POST /recitation/sessions/{id}/records` with the revision part only: one
 * atomic batch with one GPS reading. The answer is that part's results.
 */
export function useRecordRevision(groupId: string, sessionId: string) {
  return useRecitationMutation(
    groupId,
    sessionId,
    async ({ gps, records }: { gps: Gps; records: RevisionRecordWrite[] }) => {
      const result = await teacherWorkspaceApi.recordRecitation(sessionId, {
        gps,
        revision: records,
      });
      return (
        result.revision ?? ({ sessionId, results: [] } satisfies StudyBatchResult<RevisionRange>)
      );
    },
  );
}

/** `PUT /revision/records/{id}`: a corrected range, with one GPS reading. */
export function useCorrectRevision(groupId: string, sessionId: string) {
  return useRecitationMutation(
    groupId,
    sessionId,
    ({ recordId, body }: { recordId: string; body: CorrectRevisionRequest }) =>
      teacherWorkspaceApi.correctRevision(recordId, body),
  );
}

/** `POST /recitation/sessions/{id}/assignments` with one revision assignment for the next session. */
export function useDefineRevisionAssignment(groupId: string, sessionId: string) {
  return useRecitationMutation(
    groupId,
    sessionId,
    async (body: DefineRevisionAssignmentRequest) => {
      const result = await teacherWorkspaceApi.defineRecitationAssignments(sessionId, {
        revision: [body],
      });
      return result.revision;
    },
  );
}

/** `PUT /revision/assignments/{id}`. */
export function useChangeRevisionAssignment(groupId: string, sessionId: string) {
  return useRecitationMutation(
    groupId,
    sessionId,
    ({ assignmentId, range }: { assignmentId: string; range: RevisionRangeRequest }) =>
      teacherWorkspaceApi.changeRevisionAssignment(assignmentId, range),
  );
}

/** `POST /revision/assignments/{id}/cancel`. */
export function useCancelRevisionAssignment(groupId: string, sessionId: string) {
  return useRecitationMutation(groupId, sessionId, (assignmentId: string) =>
    teacherWorkspaceApi.cancelRevisionAssignment(assignmentId),
  );
}
