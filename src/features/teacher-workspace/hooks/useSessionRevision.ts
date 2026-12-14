/**
 * Per-item writes on a session's revision (Swagger 0.85.0 keeps them per module):
 * correct a record, change or cancel an assignment. Each reads the shared
 * recitation again (`useRecitationMutation`).
 */
import { teacherWorkspaceApi } from '../api/teacher-workspace.api';
import type {
  CorrectRevisionRequest,
  RevisionRangeRequest,
} from '../types/teacher-workspace.types';
import { useRecitationMutation } from './useSessionRecitation';

/** `PUT /revision/records/{id}`: a corrected range, with one GPS reading. */
export function useCorrectRevision(groupId: string, sessionId: string) {
  return useRecitationMutation(
    groupId,
    sessionId,
    ({ recordId, body }: { recordId: string; body: CorrectRevisionRequest }) =>
      teacherWorkspaceApi.correctRevision(recordId, body),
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
