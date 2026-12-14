/**
 * Per-item writes on a session's memorization (Swagger 0.85.0 keeps them per module):
 * correct a record, change or cancel an assignment. Each reads the shared
 * recitation again (`useRecitationMutation`).
 */
import { teacherWorkspaceApi } from '../api/teacher-workspace.api';
import type { CorrectMemorizationRequest, RangeRequest } from '../types/teacher-workspace.types';
import { useRecitationMutation } from './useSessionRecitation';

/** `PUT /memorization/records/{id}`: a corrected range, with one GPS reading. */
export function useCorrectMemorization(groupId: string, sessionId: string) {
  return useRecitationMutation(
    groupId,
    sessionId,
    ({ recordId, body }: { recordId: string; body: CorrectMemorizationRequest }) =>
      teacherWorkspaceApi.correctMemorization(recordId, body),
  );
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
