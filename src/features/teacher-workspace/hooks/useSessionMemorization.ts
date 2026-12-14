import type { QuranRange } from '@/features/academics';
import type { Gps } from '@/features/public-creation';

import { teacherWorkspaceApi } from '../api/teacher-workspace.api';
import type {
  CorrectMemorizationRequest,
  DefineAssignmentRequest,
  MemorizationRecordWrite,
  RangeRequest,
  StudyBatchResult,
} from '../types/teacher-workspace.types';
import { useRecitationMutation, useRecitationStudy } from './useSessionRecitation';

/**
 * The session's memorization, from the shared `GET /recitation/sessions/{id}`:
 * only for the Teacher assigned to the session (`enabled` says so); refreshed
 * every minute while it can still change.
 */
export function useSessionMemorization(
  groupId: string,
  sessionId: string,
  options: { enabled: boolean; live: boolean },
) {
  return useRecitationStudy('memorization', groupId, sessionId, options);
}

/**
 * `POST /recitation/sessions/{id}/records` with the memorization part only:
 * one atomic batch with one GPS reading. The answer is that part's results.
 */
export function useRecordMemorization(groupId: string, sessionId: string) {
  return useRecitationMutation(
    groupId,
    sessionId,
    async ({ gps, records }: { gps: Gps; records: MemorizationRecordWrite[] }) => {
      const result = await teacherWorkspaceApi.recordRecitation(sessionId, {
        gps,
        memorization: records,
      });
      return (
        result.memorization ?? ({ sessionId, results: [] } satisfies StudyBatchResult<QuranRange>)
      );
    },
  );
}

/** `PUT /memorization/records/{id}`: a corrected range, with one GPS reading. */
export function useCorrectMemorization(groupId: string, sessionId: string) {
  return useRecitationMutation(
    groupId,
    sessionId,
    ({ recordId, body }: { recordId: string; body: CorrectMemorizationRequest }) =>
      teacherWorkspaceApi.correctMemorization(recordId, body),
  );
}

/** `POST /recitation/sessions/{id}/assignments` with one memorization assignment for the next session. */
export function useDefineAssignment(groupId: string, sessionId: string) {
  return useRecitationMutation(groupId, sessionId, async (body: DefineAssignmentRequest) => {
    const result = await teacherWorkspaceApi.defineRecitationAssignments(sessionId, {
      memorization: [body],
    });
    return result.memorization;
  });
}

/** `PUT /memorization/assignments/{id}`. */
export function useChangeAssignment(groupId: string, sessionId: string) {
  return useRecitationMutation(
    groupId,
    sessionId,
    ({ assignmentId, range }: { assignmentId: string; range: RangeRequest }) =>
      teacherWorkspaceApi.changeMemorizationAssignment(assignmentId, range),
  );
}

/** `POST /memorization/assignments/{id}/cancel`. */
export function useCancelAssignment(groupId: string, sessionId: string) {
  return useRecitationMutation(groupId, sessionId, (assignmentId: string) =>
    teacherWorkspaceApi.cancelMemorizationAssignment(assignmentId),
  );
}
